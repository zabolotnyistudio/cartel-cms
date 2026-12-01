import type { CollectionConfig } from 'payload'

import { publicSiteURL } from '../utilities/publicURL'

import { adminOrSelf, hiddenUnlessAdmin, isAdmin, isAdminField, isAdminUser } from '../access'
import { ensureDefaultRoles } from './Roles'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: {
    singular: { uk: 'Користувач', en: 'User' },
    plural: { uk: 'Користувачі', en: 'Users' },
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role'],
    group: { uk: 'Налаштування', en: 'Settings' },
    hidden: hiddenUnlessAdmin,
  },
  auth: {
    // Разом із користувачем завантажується його роль із правами — на кожен запит, тож зміна прав діє одразу
    depth: 1,
    tokenExpiration: 60 * 60 * 12, // 12 годин
    maxLoginAttempts: 10,
    lockTime: 10 * 60 * 1000,
    cookies: {
      sameSite: 'Lax',
      // На HTTPS-домені cookie авторизації передається лише захищеним з'єднанням
      secure: publicSiteURL().startsWith('https://'),
    },
  },
  access: {
    // Увійти в адмінку може будь-який користувач з роллю
    admin: ({ req }) => Boolean(req.user),
    read: adminOrSelf,
    create: isAdmin,
    update: adminOrSelf,
    delete: isAdmin,
    unlock: isAdmin,
  },
  hooks: {
    beforeValidate: [
      // Перший створений користувач завжди стає адміністратором (у порожній базі ролі створюються автоматично)
      async ({ data, operation, req }) => {
        if (operation === 'create' && data) {
          const { totalDocs } = await req.payload.count({ collection: 'users', req, overrideAccess: true })
          if (totalDocs === 0) data.role = await ensureDefaultRoles(req.payload, req)
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: { uk: 'Ім’я', en: 'Name' },
      required: true,
    },
    {
      name: 'role',
      type: 'relationship',
      relationTo: 'roles',
      label: { uk: 'Роль', en: 'Role' },
      required: true,
      access: {
        create: isAdminField,
        // Власну роль змінити не можна навіть адміністратору: так неможливо випадково лишити сайт без адміністратора
        update: ({ req, id }) => isAdminUser(req.user) && String(id) !== String(req.user?.id),
      },
      admin: {
        position: 'sidebar',
        allowCreate: false,
        allowEdit: false,
        description: {
          uk: 'Роль визначає доступ до розділів. Ролі створюються в розділі «Ролі». Змінювати роль може лише адміністратор (і не собі).',
          en: 'The role defines access to sections. Roles are created in “Roles”. Only an administrator can change a role (and not their own).',
        },
      },
    },
  ],
}
