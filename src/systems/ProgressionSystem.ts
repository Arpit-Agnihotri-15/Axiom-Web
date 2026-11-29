import type { Attributes, DeityId } from '../core/Types.ts';

export class ProgressionSystem {
  stats: Attributes = {
    offence: 10,
    magic: 10,
    defence: 10,
    level: 1,
    hp: 120,
    maxHp: 120,
    mp: 60,
    maxMp: 60,
    shards: 15,
    elixirs: 2,
    blessed: false,
  };

  selectedDeity: DeityId | null = null;
  cluesFound = new Set<string>();
  onChange?: () => void;

  chooseDeity(deity: DeityId): void {
    this.selectedDeity = deity;
    if (deity === 'dragon') this.addAttributes(3, 1, 1);
    else if (deity === 'phoenix') this.addAttributes(1, 3, 1);
    else this.addAttributes(1, 1, 3);
  }

  addAttributes(offence: number, magic: number, defence: number): void {
    this.stats.offence += offence;
    this.stats.magic += magic;
    this.stats.defence += defence;
    this.stats.maxHp = 100 + this.stats.defence * 2 + this.stats.level * 12;
    this.stats.maxMp = 50 + this.stats.magic * 2;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 20);
    this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + 15);
    this.stats.level = Math.max(1, Math.floor((this.stats.offence + this.stats.magic + this.stats.defence - 24) / 6) + 1);
    this.onChange?.();
  }

  grantBlessing(): void {
    this.stats.blessed = true;
    this.addAttributes(6, 6, 6);
    this.stats.hp = this.stats.maxHp;
    this.stats.mp = this.stats.maxMp;
    this.onChange?.();
  }

  discoverClue(id: string): boolean {
    if (this.cluesFound.has(id)) return false;
    this.cluesFound.add(id);
    this.onChange?.();
    return true;
  }

  damagePlayer(raw: number, guarding: boolean): number {
    const mit = Math.max(1, raw - Math.floor(this.stats.defence * 0.32));
    const finalDmg = guarding ? Math.max(1, Math.floor(mit * 0.28)) : mit;
    this.stats.hp = Math.max(1, this.stats.hp - finalDmg); // Narrative prototype keeps player alive in boss trial at 1 HP or auto-recover
    this.onChange?.();
    return finalDmg;
  }

  healFull(): void {
    this.stats.hp = this.stats.maxHp;
    this.stats.mp = this.stats.maxMp;
    this.onChange?.();
  }

  addShards(amount: number): void {
    this.stats.shards += amount;
    this.onChange?.();
  }

  spendShards(cost: number): boolean {
    if (this.stats.shards < cost) return false;
    this.stats.shards -= cost;
    this.onChange?.();
    return true;
  }

  addElixir(count = 1): void {
    this.stats.elixirs += count;
    this.onChange?.();
  }

  useElixir(): boolean {
    if (this.stats.elixirs <= 0) return false;
    this.stats.elixirs -= 1;
    this.stats.hp = Math.min(this.stats.maxHp, this.stats.hp + 75);
    this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + 35);
    this.onChange?.();
    return true;
  }

  spendMp(cost: number): boolean {
    if (this.stats.mp < cost) return false;
    this.stats.mp -= cost;
    this.onChange?.();
    return true;
  }

  regenMp(dt: number): void {
    if (this.stats.mp < this.stats.maxMp) {
      this.stats.mp = Math.min(this.stats.maxMp, this.stats.mp + dt * 4.5);
      this.onChange?.();
    }
  }
}
