import {
  PLATFORM_SETTING_KEYS,
  PLATFORM_SETTINGS,
  type PlatformSetting,
  type PlatformSettingKey,
  type PlatformSettingValue,
  type PlatformSettingValues,
} from '@mela/contracts';
import type { Prisma } from '@mela/db';
import { Injectable, Logger } from '@nestjs/common';

import { Clock } from '#core/time/clock.js';

import {
  PlatformSettingsRepository,
  type StoredSetting,
} from '../infrastructure/platform-settings.repository.js';

import { SettingsChanges } from './settings-changes.js';

/** Long enough to keep settings off the hot paths, short enough to bound a lost message. */
export const SETTINGS_TTL_MS = 30_000;

type Snapshot = { values: PlatformSettingValues; rows: StoredSetting[]; loadedAt: number };

/**
 * Mela's settings, read through a short in-process cache (decision 490). Every value is parsed
 * through its key's schema, and one that no longer parses, say after a ceiling was lowered in
 * code, falls back to its default and is logged, rather than reaching a price or a limit.
 */
@Injectable()
export class PlatformSettings {
  private readonly logger = new Logger(PlatformSettings.name);
  private snapshot: Snapshot | null = null;
  private loading: Promise<Snapshot> | null = null;
  /** Moves on with every change, so a read that started before one doesn't cache what it read. */
  private generation = 0;

  constructor(
    private readonly repository: PlatformSettingsRepository,
    private readonly clock: Clock,
    changes: SettingsChanges,
  ) {
    changes.listen((change) => {
      if (change === null || change.scope === 'platform') {
        this.forget();
      }
    });
  }

  async get<Key extends PlatformSettingKey>(key: Key): Promise<PlatformSettingValue<Key>> {
    return (await this.load()).values[key];
  }

  async all(): Promise<PlatformSettingValues> {
    return (await this.load()).values;
  }

  /** Every setting with its default and who changed it last, read fresh for the console. */
  async describe(): Promise<PlatformSetting[]> {
    this.forget();
    const { values, rows } = await this.load();
    const byKey = new Map(rows.map((row) => [row.key, row]));

    return PLATFORM_SETTING_KEYS.map((key) => {
      const row = byKey.get(key);

      return {
        key,
        value: values[key],
        default: PLATFORM_SETTINGS[key].default,
        updatedAt: row?.updatedAt.toISOString() ?? null,
        updatedByName: row?.updatedByName ?? null,
      };
    });
  }

  /** The stored value, parsed, or the default. For a change's "before". */
  parse<Key extends PlatformSettingKey>(
    key: Key,
    stored: Prisma.JsonValue | null,
  ): PlatformSettingValue<Key> {
    const { schema, default: fallback } = PLATFORM_SETTINGS[key];

    if (stored === null) {
      return fallback as PlatformSettingValue<Key>;
    }

    const parsed = schema.safeParse(stored);

    if (!parsed.success) {
      this.logger.warn({ key }, 'A stored setting no longer parses, so its default applies');

      return fallback as PlatformSettingValue<Key>;
    }

    return parsed.data as PlatformSettingValue<Key>;
  }

  private forget(): void {
    this.snapshot = null;
    this.loading = null;
    this.generation += 1;
  }

  private load(): Promise<Snapshot> {
    const now = this.clock.now().getTime();
    const generation = this.generation;

    if (this.snapshot && now - this.snapshot.loadedAt < SETTINGS_TTL_MS) {
      return Promise.resolve(this.snapshot);
    }

    // Requests that miss together share one read.
    this.loading ??= this.repository
      .all()
      .then((rows) => {
        const byKey = new Map(rows.map((row) => [row.key, row.value]));
        const values = Object.fromEntries(
          PLATFORM_SETTING_KEYS.map((key) => [key, this.parse(key, byKey.get(key) ?? null)]),
        ) as PlatformSettingValues;
        const snapshot = { values, rows, loadedAt: now };

        if (generation === this.generation) {
          this.snapshot = snapshot;
          this.loading = null;
        }

        return snapshot;
      })
      .catch((error: unknown) => {
        if (generation === this.generation) {
          this.loading = null;
        }

        throw error;
      });

    return this.loading;
  }
}
