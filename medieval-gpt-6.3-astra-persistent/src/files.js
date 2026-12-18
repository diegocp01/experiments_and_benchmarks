// The portable build replaces this resolver with the same named blob
// resources. Node and the served page use native relative file URLs.
export const local=name=>new URL('../'+name,import.meta.url);
