import type { GroupField, GroupRule, Person } from "./types";

/** The value a person has for a grouping field (site id for location, person id for manager). */
export const groupValue = (person: Pick<Person, "department" | "siteId" | "managerId" | "jobTitle">, field: GroupField): string | null =>
  field === "department" ? person.department
  : field === "location" ? person.siteId
  : field === "manager" ? person.managerId
  : person.jobTitle;

export const matchesRule = (person: Pick<Person, "department" | "siteId" | "managerId" | "jobTitle">, rule: GroupRule): boolean => {
  const value = groupValue(person, rule.field);
  return value !== null && rule.values.includes(value);
};

/** A person matching any rule is in the group. No rules = nobody. */
export const matchesAnyRule = (person: Pick<Person, "department" | "siteId" | "managerId" | "jobTitle">, rules: GroupRule[]): boolean =>
  rules.some((rule) => matchesRule(person, rule));

/** Group membership is computed, never stored: active people matching any rule. */
export const membersOf = (people: Person[], rules: GroupRule[]): Person[] =>
  people.filter((p) => p.status === "active" && matchesAnyRule(p, rules));
