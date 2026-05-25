export type SupportedPlatform = 'android' | 'ios';

export type AppVersionPolicy = {
  platform: SupportedPlatform;
  minimumSupportedVersion: string;
  latestVersion: string | null;
  forceUpdate: boolean;
  title: string | null;
  message: string | null;
  storeUrl: string | null;
};

export type StoreUpdatePrompt = {
  required: boolean;
  title: string;
  message: string;
  storeUrl: string;
};
