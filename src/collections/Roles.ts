import { APIError, type Access, type CollectionConfig, type Field, type Payload, type PayloadRequest } from 'payload'

import { hiddenUnlessAdmin, isAdmin, isAdminUser, roleOf, SECTIONS, type Level, type Section } from '../access'

const L = (uk: string, en: string) => ({ uk, en })

/** Розділи адмінки, до яких можна дати доступ, — у тому порядку, як їх бачить адміністратор */
export const SECTION_LABELS: Record<Section, { uk: string; en: string }> = {
  pages: L('Сторінки', 'Pages'),
  brands: L('Бренди', 'Brands'),
  investments: L('Інвестиції', 'Investments'),
  media: L('Медіатека (фото й відео)', 'Media library (photos and videos)'),
  settings: L('Контакти компанії (контакти, футер, аналітика, сповіщення)', 'Company contacts (contacts, footer, analytics, notifications)'),
  inquiries: L('Звернення з форм сайту', 'Inquiries from site forms'),
  vacancies: L('Вакансії', 'Vacancies'),
  applications: L('Заявки кандидатів і резюме', 'Candidate applications and resumes'),
  redirects: L('Переадресації', 'Redirects'),
}

const levelOptions = [
  { label: L('Немає доступу', 'No access'), value: 'none' },
  { label: L('Перегляд', 'View only'), value: 'read' },
  { label: L('Редагування', 'Edit'), value: 'edit' },
]

const permissionField = (section: Section): Field => ({
  name: section,
  type: 'select',
  label: SECTION_LABELS[section],
  options: levelOptions,
  defaultValue: 'none',
  required: true,
  admin: { isClearable: false },
})

/** Ролі, які створюються автоматично в порожній базі. Їх можна змінювати; роль адміністратора — захищена. */
export const DEFAULT_ROLES: { key: string; name: string; fullAccess: boolean; permissions: Partial<Record<Section, Level>> }[] = [
  { key: 'admin', name: 'Адміністратор', fullAccess: true, permissions: {} },
  {
    key: 'marketing',
    name: 'Маркетинг',
    fullAccess: false,
    permissions: { pages: 'edit', brands: 'edit', investments: 'edit', media: 'edit', settings: 'edit', inquiries: 'edit' },
  },
  { key: 'hr', name: 'HR', fullAccess: false, permissions: { vacancies: 'edit', applications: 'edit' } },
]

const fullPermissions = (partial: Partial<Record<Section, Level>>) =>
  Object.fromEntries(SECTIONS.map((s) => [s, partial[s] ?? 'none'])) as Record<Section, Level>

/** Створює стандартні ролі, якщо ролей ще немає (порожня база). Повертає id ролі адміністратора. */
export const ensureDefaultRoles = async (payload: Payload, req?: PayloadRequest): Promise<number | string | undefined> => {
  const existing = await payload.find({ collection: 'roles', where: { key: { equals: 'admin' } }, limit: 1, depth: 0, overrideAccess: true, req })
  if (existing.docs[0]) return existing.docs[0].id
  const { totalDocs } = await payload.count({ collection: 'roles', overrideAccess: true, req })
  let adminID: number | string | undefined
  for (const role of DEFAULT_ROLES) {
    if (totalDocs > 0 && role.key !== 'admin') continue // ролі вже налаштовані — додаємо лише відсутню роль адміністратора
    const doc = await payload.create({
      collection: 'roles',
      data: { key: role.key, name: role.name, fullAccess: role.fullAccess, permissions: fullPermissions(role.permissions) } as never,
      overrideAccess: true,
      req,
    })
    if (role.key === 'admin') adminID = doc.id
  }
  return adminID
}

/** Адміністратор бачить усі ролі, інші користувачі — лише власну (щоб у профілі показувалась її назва) */
const adminOrOwnRole: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  const own = roleOf(req.user)?.id
  return own ? { id: { equals: own } } : false
}

export const Roles: CollectionConfig = {
  slug: 'roles',
  labels: {
    singular: L('Роль', 'Role'),
    plural: L('Ролі', 'Roles'),
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'fullAccess', 'updatedAt'],
    group: L('Налаштування', 'Settings'),
    hidden: hiddenUnlessAdmin,
    description: L(
      'Роль визначає, які розділи адмінки бачить користувач і що може в них робити. Створіть роль, оберіть рівень доступу для кожного розділу, а потім призначте її користувачу в розділі «Користувачі». Зміни діють одразу.',
      'A role defines which admin sections a user sees and what they can do there. Create a role, choose the access level for each section, then assign it to a user in “Users”. Changes apply immediately.',
    ),
  },
  access: {
    read: adminOrOwnRole,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        // Роль адміністратора завжди має повний доступ — інакше можна лишитися без жодного адміністратора
        if (originalDoc?.key === 'admin' || data?.key === 'admin') data.fullAccess = true
        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const role = await req.payload.findByID({ collection: 'roles', id, depth: 0, overrideAccess: true, req }).catch(() => null)
        if (role?.key === 'admin') {
          throw new APIError('Роль адміністратора видалити не можна. — The administrator role cannot be deleted.', 400)
        }
        const { totalDocs } = await req.payload.count({ collection: 'users', where: { role: { equals: id } }, overrideAccess: true, req })
        if (totalDocs > 0) {
          throw new APIError(
            `Цю роль мають користувачі (${totalDocs}). Спершу призначте їм іншу роль. — This role is assigned to ${totalDocs} user(s). Assign them another role first.`,
            400,
          )
        }
      },
    ],
  },
  fields: [
    {
      name: 'name',
      type: 'text',
      label: L('Назва ролі', 'Role name'),
      required: true,
      unique: true,
      admin: { description: L('Наприклад: «Контент-менеджер», «Рекрутер», «SMM».', 'E.g. “Content manager”, “Recruiter”, “SMM”.') },
    },
    {
      // службова позначка стандартних ролей (admin / marketing / hr); у власних ролей порожня
      name: 'key',
      type: 'text',
      unique: true,
      access: { create: () => false, update: () => false },
      admin: { hidden: true },
    },
    {
      name: 'fullAccess',
      type: 'checkbox',
      label: L('Повний доступ (адміністратор)', 'Full access (administrator)'),
      defaultValue: false,
      admin: {
        description: L(
          'Усі розділи, а також керування користувачами й ролями. Давайте лише тим, кому довіряєте повністю.',
          'All sections plus managing users and roles. Give it only to people you fully trust.',
        ),
      },
    },
    {
      name: 'permissions',
      type: 'group',
      label: L('Доступ до розділів', 'Access to sections'),
      admin: {
        condition: (data) => !data?.fullAccess,
        description: L(
          '«Перегляд» — користувач бачить розділ, але не може нічого змінити. «Редагування» — може створювати, змінювати, публікувати й видаляти. «Немає доступу» — розділ прихований.',
          '“View only” — the user sees the section but cannot change anything. “Edit” — can create, change, publish and delete. “No access” — the section is hidden.',
        ),
      },
      fields: SECTIONS.map(permissionField),
    },
  ],
}
