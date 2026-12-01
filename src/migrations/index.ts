import * as migration_20261126_104103_initial from './20261126_104103_initial';
import * as migration_20261126_121819_forms_analytics_redirects from './20261126_121819_forms_analytics_redirects';
import * as migration_20261127_092237_roles from './20261127_092237_roles';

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
];
