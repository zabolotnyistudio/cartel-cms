import * as migration_20261126_104103_initial from './20261126_104103_initial';
import * as migration_20261126_121819_forms_analytics_redirects from './20261126_121819_forms_analytics_redirects';
import * as migration_20261127_092237_roles from './20261127_092237_roles';
import * as migration_20261201_163640_storage_fields from './20261201_163640_storage_fields';

export const migrations = [
  {
    up: migration_20261126_104103_initial.up,
    down: migration_20261126_104103_initial.down,
    name: '20261126_104103_initial',
  },
  {
    up: migration_20261126_121819_forms_analytics_redirects.up,
    down: migration_20261126_121819_forms_analytics_redirects.down,
    name: '20261126_121819_forms_analytics_redirects',
  },
  {
    up: migration_20261127_092237_roles.up,
    down: migration_20261127_092237_roles.down,
    name: '20261127_092237_roles',
  },
  {
    up: migration_20261201_163640_storage_fields.up,
    down: migration_20261201_163640_storage_fields.down,
    name: '20261201_163640_storage_fields'
  },
];
