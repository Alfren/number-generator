export const GROUP_NAME_MAX = 60;
export const GROUP_COUNT_MIN = 1;
export const GROUP_COUNT_MAX = 999;

export function normalizeName(value) {
  return value.trim().replace(/\s+/g, " ");
}

export function isRenderableGroup(group) {
  return Boolean(
    group &&
      typeof group.name === "string" &&
      group.name.trim() &&
      Array.isArray(group.count) &&
      group.count.length > 0 &&
      group.count.every((value) => Number.isInteger(value)) &&
      Number.isInteger(group.next) &&
      group.next >= 0,
  );
}

export function normalizeGroup(group) {
  return {
    name: group.name,
    count: group.count,
    next: Math.min(Math.max(group.next, 0), group.count.length),
  };
}

export function sortGroups(groups) {
  return [...groups].sort((a, b) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
  );
}

export function formatNumber(value) {
  return Number(value).toLocaleString();
}

export function pluralize(count, singular, plural) {
  return count === 1 ? singular : plural || `${singular}s`;
}
