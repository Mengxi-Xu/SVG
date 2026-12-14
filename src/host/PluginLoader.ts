import { readFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { Command } from '../cli/Command.js';
import { CommandRegistry } from '../cli/CommandRegistry.js';
import { ShapeFactory } from '../model/ShapeFactory.js';
import { ShapeProvider } from '../model/ShapeProvider.js';
import { Editor } from '../application/Editor.js';
import { AttributeHandler } from '../application/AttributeHandler.js';
import { AttributeRuntime } from '../application/AttributeRuntime.js';
import { TreeDecorator } from '../application/TreeDecorator.js';

type Manifest = {name:string; contributes?: Record<string, string[]>};
type Context = {registerCommand(command:Command):void; registerShape(provider:ShapeProvider):void;
  registerDecorator(decorator:TreeDecorator):void; registerAttributeHandler(handler:AttributeHandler):void};
type Plugin = {activate(context:Context, options?:unknown):void | Promise<void>};
const CATEGORIES = ['shapes','commands','decorators','attributes'] as const;

/** Host-only loader. Both code and config assembly use activate() and identical staged validation. */
export class PluginLoader {
  constructor(private readonly editor:Editor, private readonly commands:CommandRegistry,
    private readonly shapes:ShapeFactory, private readonly report:(message:string)=>void,
    private readonly attributes:AttributeRuntime = new AttributeRuntime(report)) {}

  async activate(plugin:Plugin, manifest:Manifest, options?:unknown):Promise<void> {
    const commands:Command[]=[]; const shapes:ShapeProvider[]=[]; const decorators:TreeDecorator[]=[];
    const handlers:AttributeHandler[]=[]; let active=true;
    const pendingCommands=new CommandRegistry(this.editor); const pendingShapes=new ShapeFactory();
    const pendingAttributes=new AttributeRuntime(this.report);
    for(const command of this.commands.entries()) pendingCommands.register(command);
    for(const shape of this.shapes.entries()) pendingShapes.register(shape);
    for(const handler of this.attributes.entries()) pendingAttributes.register(handler);
    try {
      await plugin.activate(Object.freeze({
        registerCommand:(command:Command)=>{if(!active) throw new Error('registration closed'); pendingCommands.register(command); commands.push(command);},
        registerShape:(shape:ShapeProvider)=>{if(!active) throw new Error('registration closed'); pendingShapes.register(shape); shapes.push(shape);},
        registerDecorator:(decorator:TreeDecorator)=>{
          if(!active) throw new Error('registration closed');
          PluginLoader.validateDecorator(decorator, this.editor.treeDecorators, decorators);
          decorators.push(decorator);
        },
        registerAttributeHandler:(handler:AttributeHandler)=>{
          if(!active) throw new Error('registration closed');
          pendingAttributes.register(handler); handlers.push(handler);
        },
      }), options);
      active=false;
      const actual:Record<string,string[]>={commands:commands.map(c=>c.name),shapes:shapes.map(s=>s.type),
        decorators:decorators.map(d=>d.name),attributes:handlers.map(h=>h.name)};
      const declared=manifest.contributes ?? {};
      const canonical=(value:Record<string,string[]>)=>JSON.stringify(Object.fromEntries(
        CATEGORIES.map(key=>[key,[...new Set(value[key]??[])].sort()])));
      if(Object.keys(declared).some(key=>!(key in actual)) || Object.values(declared).some(v=>!Array.isArray(v)||v.some(n=>typeof n!=='string'))
        || canonical(declared)!==canonical(actual)) {
        this.report(`error: plugin manifest mismatch: ${manifest.name} (declared: ${canonical(declared)}, registered: ${canonical(actual)})`);return;
      }
      for(const command of commands) this.commands.register(command);
      for(const shape of shapes) this.shapes.register(shape);
      for(const decorator of decorators) this.editor.addDecorator(decorator);
      for(const handler of handlers) this.attributes.register(handler);
    } catch(error) {
      const message=error instanceof Error?error.message:String(error);
      this.report(message.startsWith('duplicate registration:') || message.startsWith('ambiguous attribute handlers:')
        || message.startsWith('invalid decorator registration') ? 'error: '+message
        : `error: plugin failed to activate: ${manifest.name} (${message.replace(/[\r\n]+/g,' ')})`);
    } finally {active=false;}
  }

  private static validateDecorator(decorator:TreeDecorator, installed:readonly TreeDecorator[],
    pending:readonly TreeDecorator[]):void {
    if(!decorator || typeof decorator.name!=='string' || !/^[a-z][a-z0-9-]*$/.test(decorator.name)
      || !Number.isFinite(decorator.order) || typeof decorator.decorate!=='function' || typeof decorator.reset!=='function')
      throw new Error('invalid decorator registration');
    if([...installed,...pending].some(other=>other.name===decorator.name))
      throw new Error(`duplicate registration: decorators/${decorator.name}`);
  }

  async config(file:string):Promise<void> {
    const absolute=resolve(file); let entries:{module:string;enabled?:boolean;options?:unknown}[];
    try {
      const config=JSON.parse(readFileSync(absolute,'utf8'));
      if(!config || !Array.isArray(config.plugins) || config.plugins.some((p:any)=>!p || typeof p.module!=='string' || !p.module.trim()
        || (p.enabled!==undefined && typeof p.enabled!=='boolean'))) throw new Error();
      entries=config.plugins;
    } catch {this.report('error: invalid plugin config');return;}
    const require=createRequire(pathToFileURL(absolute));
    for(const entry of entries) {
      if(entry.enabled===false)continue;
      let target:string;
      try {target=require.resolve(entry.module.startsWith('.') ? resolve(dirname(absolute),entry.module) : entry.module);}
      catch {this.report(`error: plugin not found: ${entry.module}`);continue;}
      let manifest:Manifest={name:entry.module};
      try {
        let directory=dirname(target);
        for(;;){
          try {manifest=JSON.parse(readFileSync(join(directory,'package.json'),'utf8'));break;} catch(error:any){if(error.code!=='ENOENT')throw error;}
          const parent=dirname(directory);if(parent===directory)throw new Error('plugin manifest not found');directory=parent;
        }
        const loaded=await import(pathToFileURL(target).href);
        if(!('default' in loaded)){this.report(`error: plugin has no default export: ${entry.module}`);continue;}
        await this.activate(loaded.default,manifest,entry.options);
      } catch(error) {this.report(`error: plugin failed to activate: ${manifest.name} (${String(error instanceof Error?error.message:error).replace(/[\r\n]+/g,' ')})`);}
    }
  }
}
