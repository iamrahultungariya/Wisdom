import {
  CATEGORY_ICONS,
  type CategoryIconDef,
  type CategoryIconId,
} from './categoryIcons'

const ICON_MAP = new Map<CategoryIconId, CategoryIconDef>(
  CATEGORY_ICONS.map((item) => [item.id, item]),
)

export function CategoryIcon({
  icon,
  size = 14,
}: {
  icon: CategoryIconId
  size?: number
}) {
  const def = ICON_MAP.get(icon) ?? ICON_MAP.get('tag')!
  return <>{def.render(size)}</>
}
