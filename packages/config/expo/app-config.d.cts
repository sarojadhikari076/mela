/** A config plugin by name, alone or with its options, as Expo's `plugins` list takes one. */
type Plugin = string | [string, unknown];

export declare const ADAPTIVE_ICON: {
  foregroundImage: string;
  monochromeImage: string;
  backgroundColor: string;
};
export declare const SHARED_PLUGINS: Plugin[];
export declare const EXPERIMENTS: { typedRoutes: boolean; reactCompiler: boolean };
