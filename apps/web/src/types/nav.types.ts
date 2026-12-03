export type NavIconKey =
  | 'courses'
  | 'lessons'
  | 'roadmap'
  | 'my-courses'
  | 'qa'
  | 'support';

export interface NavChildItem {
  id: string;
  label: string;
  href: string;
  description: string;
  icon?: NavIconKey;
  requiresStudent?: boolean;
}

export interface NavItem {
  id: string;
  label: string;
  href: string;
  isActive?: boolean;
  children?: NavChildItem[];
}

export interface FooterLink {
  label: string;
  href: string;
}

export interface FooterColumn {
  title: string;
  links: FooterLink[];
}
