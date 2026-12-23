/** Tiny typed-by-convention event bus: 'wall','car','pass','lap','finish','phase','shift','yellow','radio','replay'... */
export class Bus {
  private m = new Map<string, Set<(e: any) => void>>();
  on(k: string, f: (e: any) => void) { let s = this.m.get(k); if (!s) this.m.set(k, (s = new Set())); s.add(f); return () => s!.delete(f); }
  emit(k: string, e: any = {}) { this.m.get(k)?.forEach((f) => f(e)); this.m.get('*')?.forEach((f) => f({ kind: k, ...e })); }
}
