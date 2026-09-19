export const isHRRole = (role: string | undefined): boolean => {
  if (!role) return false;
  const hrRegex = /\b(hr|chro|human resources?|recruit(ers?|ments?|ing)?|talent|acquisition|sourc(er|ing)|hiring|people\s*(&|and)?\s*(ops|operations|officer|partner|culture)|staffing|head|chief|manager|director|president|vp)\b/i;
  return hrRegex.test(role);
};
