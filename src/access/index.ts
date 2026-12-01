import type { Access, FieldAccess } from 'payload'

/**
 * Права доступу.
 *
 * Роль — це запис колекції «Ролі», який створює адміністратор. У ролі для кожного розділу адмінки
 * вказано рівень: «немає доступу», «перегляд» або «редагування». Роль із позначкою «Повний доступ»
 * може все, включно з користувачами й ролями.
 *
 * Payload на кожен запит завантажує користувача разом із його роллю (auth.depth = 1 у Users),
 * тому зміна прав ролі діє одразу, без повторного входу.
 * Якщо роль чомусь не завантажена (у user.role лише id) — доступу немає: перевірки «закриваються», а не «відкриваються».
 */

export const SECTIONS = [
  'pages',
  'brands',
  'investments',
  'media',
  'settings',
  'inquiries',
  'vacancies',
  'applications',
  'redirects',
] as const
export type Section = (typeof SECTIONS)[number]
export type Level = 'none' | 'read' | 'edit'

/** Розділи контенту сайту, у яких є чернетки й попередній перегляд */
export const CONTENT_SECTIONS: Section[] = ['pages', 'brands', 'investments']

type RoleDoc = {
  id?: number | string
  name?: string | null
  key?: string | null
  fullAccess?: boolean | null
  permissions?: Partial<Record<Section, Level | null>> | null
}
export type MaybeUser = { id?: number | string; role?: RoleDoc | number | string | null } | null | undefined

/** Роль користувача як об'єкт (або null, якщо користувача немає чи роль не завантажена) */
export const roleOf = (user: unknown): RoleDoc | null => {
  const role = (user as MaybeUser)?.role
  return role && typeof role === 'object' ? role : null
}

/** Повний доступ: користувачі, ролі та всі розділи */
export const isAdminUser = (user: unknown): boolean => roleOf(user)?.fullAccess === true

export const levelOf = (user: unknown, section: Section): Level => {
  const role = roleOf(user)
  if (!role) return 'none'
  if (role.fullAccess === true) return 'edit'
  const level = role.permissions?.[section]
  return level === 'read' || level === 'edit' ? level : 'none'
}

/** Бачить розділ в адмінці (перегляд або редагування) */
export const canRead = (user: unknown, section: Section): boolean => levelOf(user, section) !== 'none'
/** Може створювати, змінювати й видаляти записи розділу */
export const canEdit = (user: unknown, section: Section): boolean => levelOf(user, section) === 'edit'

/** Попередній перегляд чернеток на сайті: будь-хто, хто бачить хоча б один розділ контенту */
export const canPreviewSite = (user: unknown): boolean => CONTENT_SECTIONS.some((s) => canRead(user, s))

// ---------- правила для колекцій ----------

export const isAdmin: Access = ({ req }) => isAdminUser(req.user)
export const isAdminField: FieldAccess = ({ req }) => isAdminUser(req.user)

export const readAccess =
  (section: Section): Access =>
  ({ req }) =>
    canRead(req.user, section)

export const editAccess =
  (section: Section): Access =>
  ({ req }) =>
    canEdit(req.user, section)

export const readFieldAccess =
  (section: Section): FieldAccess =>
  ({ req }) =>
    canRead(req.user, section)

/**
 * Контент із чернетками: хто має доступ до розділу, бачить усе (включно з чернетками),
 * усі інші (гості та користувачі без доступу) — лише опубліковане.
 */
export const publishedOr =
  (section: Section): Access =>
  ({ req }) =>
    canRead(req.user, section) ? true : { _status: { equals: 'published' } }

/** Вакансії: з доступом до розділу — усі, інші — тільки активні */
export const activeVacanciesOr: Access = ({ req }) => (canRead(req.user, 'vacancies') ? true : { status: { equals: 'active' } })

/** Користувачі: адміністратор бачить усіх, інші — тільки себе */
export const adminOrSelf: Access = ({ req }) => {
  if (isAdminUser(req.user)) return true
  if (req.user) return { id: { equals: req.user.id } }
  return false
}

// ---------- меню адмінки (admin.hidden) ----------
// Приховування пункту меню — лише зручність; сам доступ завжди перевіряють правила вище на сервері.

/** Сховати розділ від тих, хто не має до нього доступу */
export const hiddenUnlessCan =
  (section: Section) =>
  ({ user }: { user: unknown }): boolean =>
    !canRead(user, section)

/** Сховати від усіх, крім адміністратора */
export const hiddenUnlessAdmin = ({ user }: { user: unknown }): boolean => !isAdminUser(user)
