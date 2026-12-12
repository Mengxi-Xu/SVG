export interface DirectoryAccess {
  currentPath(): string;
  list(path: string): readonly { name: string; directory: boolean }[];
}
