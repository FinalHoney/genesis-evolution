import type { DomainPlugin } from './contracts.ts';

export class DomainRegistryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'DomainRegistryError';
  }
}

const DOMAIN_ID = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/** Domains known to a running kernel. The kernel looks them up by id and imports none of them. */
export class DomainRegistry {
  readonly #plugins = new Map<string, DomainPlugin>();

  register<TSpec>(plugin: DomainPlugin<TSpec>): void {
    if (!DOMAIN_ID.test(plugin.id)) {
      throw new DomainRegistryError(`Domain id must be lower-case words joined by hyphens: "${plugin.id}"`);
    }
    if (this.#plugins.has(plugin.id)) {
      throw new DomainRegistryError(`Domain "${plugin.id}" is already registered.`);
    }
    this.#plugins.set(plugin.id, plugin as DomainPlugin);
  }

  get(id: string): DomainPlugin {
    const plugin = this.#plugins.get(id);
    if (plugin === undefined) throw new DomainRegistryError(`Unknown domain "${id}".`);
    return plugin;
  }

  ids(): string[] {
    return [...this.#plugins.keys()].sort();
  }
}
