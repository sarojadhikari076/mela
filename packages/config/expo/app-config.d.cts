/** A config plugin by name, alone or with its options, as Expo's `plugins` list takes one. */
type Plugin = string | [string, unknown];

export declare const ADAPTIVE_ICON: {
  foregroundImage: string;
  monochromeImage: string;
  backgroundColor: string;
};
export declare const SHARED_PLUGINS: Plugin[];
export declare const EXPERIMENTS: { typedRoutes: boolean; reactCompiler: boolean };

/** The parts of an Expo config a personal-team build changes. */
type PersonalTeamConfig = {
  ios?: { bundleIdentifier?: string; appleTeamId?: string };
  plugins?: unknown[];
};

/** Expo's `withEntitlementsPlist`, handed in by the app. */
type WithEntitlements<Config> = (
  config: Config,
  action: (mod: Config & { modResults: Record<string, unknown> }) => never,
) => Config;

export declare function forPersonalTeam<Config extends PersonalTeamConfig>(
  config: Config,
  withEntitlementsPlist: WithEntitlements<Config>,
): Config;
