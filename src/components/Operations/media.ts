import company from '@/assets/operations/banner-company.jpg'
import academy from '@/assets/operations/badge-craftsman.png'
import hero from '@/assets/operations/banner-hero.jpg'
import h3c from '@/assets/operations/badge-h3c.png'
import redhat from '@/assets/operations/badge-redhat.png'

const builtins: Record<string, string> = {
  '/profile/banner/company.jpg': company,
  '/profile/banner/academy.jpg': academy,
  '/profile/banner/course.jpg': hero,
  '/profile/banner/product.jpg': hero,
  '/static/images/icons/h3c.png': h3c,
  '/static/images/icons/redhat.png': redhat,
  '/static/images/badge-h3c.png': h3c,
  '/static/images/badge-redhat.png': redhat
}
export const builtin = (path?: string) => path && builtins[path]
export const media = (path?: string) =>
  !path ? '' : builtin(path) || (/^https?:\/\//.test(path) ? path : import.meta.env.VITE_APP_BASE_API + path)
