import React from 'react';
import {
  Camera,
  CreditCard,
  FileText,
  UserSquare2,
  FileCheck2,
  Image as ImageIcon,
  Languages,
  Files,
  Scissors,
  ArrowUpDown,
  Minimize2,
  FileImage,
  FileType,
  Hash,
  Maximize2,
  Gauge,
  RefreshCw,
  FilePlus2,
  ScanText,
  Sparkles,
  Wand2,
  Mic,
  Search,
  LayoutTemplate,
  Users,
  Briefcase,
  Receipt,
  Settings,
  Shield,
  Mail,
  ExternalLink,
  Printer,
  Wrench,
} from 'lucide-react';

const lucideMap: Record<string, React.ComponentType<{ className?: string; size?: number }>> = {
  camera: Camera,
  'credit-card': CreditCard,
  'file-text': FileText,
  'user-square': UserSquare2,
  'file-check': FileCheck2,
  image: ImageIcon,
  languages: Languages,
  files: Files,
  scissors: Scissors,
  'arrow-up-down': ArrowUpDown,
  minimize: Minimize2,
  'file-image': FileImage,
  'file-type': FileType,
  hash: Hash,
  maximize: Maximize2,
  gauge: Gauge,
  'refresh-cw': RefreshCw,
  'file-plus': FilePlus2,
  'scan-text': ScanText,
  sparkles: Sparkles,
  wand: Wand2,
  mic: Mic,
  search: Search,
  'layout-template': LayoutTemplate,
  users: Users,
  briefcase: Briefcase,
  receipt: Receipt,
  settings: Settings,
  shield: Shield,
  mail: Mail,
  'external-link': ExternalLink,
  printer: Printer,
  wrench: Wrench,
};

interface IconResolverProps {
  library: 'lucide' | 'fontawesome';
  name: string;
  size?: 16 | 20 | 24;
  className?: string;
}

export const IconResolver: React.FC<IconResolverProps> = ({
  library,
  name,
  size = 20,
  className = '',
}) => {
  if (library === 'fontawesome') {
    const sizeClass = size === 16 ? 'text-base' : size === 24 ? 'text-2xl' : 'text-xl';
    const faClass = name.startsWith('fa-') ? name : `fa-solid fa-${name}`;
    return <i className={`${faClass} ${sizeClass} ${className}`} aria-hidden="true" />;
  }

  const LucideIcon = lucideMap[name] || Wrench;
  return <LucideIcon size={size} className={className} aria-hidden="true" />;
};
