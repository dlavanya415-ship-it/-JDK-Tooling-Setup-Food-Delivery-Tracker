import { JAVA_CORE_SOURCES, type JavaSourceDef } from './javaCoreSources';
import { JAVA_TOOLING_SOURCES } from './javaToolingSources';

export type { JavaSourceDef };

export const PROJECT_NAME = 'food-delivery-tracker';

export const PROJECT_FILES: JavaSourceDef[] = [
  ...JAVA_TOOLING_SOURCES.filter((f) => f.category === 'Build & Tooling'),
  ...JAVA_TOOLING_SOURCES.filter((f) => f.category === 'Configuration'),
  ...JAVA_CORE_SOURCES,
  ...JAVA_TOOLING_SOURCES.filter((f) => f.category === 'Tests (junit5)'),
  ...JAVA_TOOLING_SOURCES.filter((f) => f.category === 'Documentation'),
];

export const DEFAULT_CONFIG_PROPERTIES =
  JAVA_TOOLING_SOURCES.find((f) => f.path === 'src/main/resources/config.properties')?.content ?? '';

export const FILE_CATEGORIES: JavaSourceDef['category'][] = [
  'Build & Tooling',
  'Configuration',
  'Source (main)',
  'Tests (junit5)',
  'Documentation',
];
