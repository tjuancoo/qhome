'use client';

import React from 'react';
import {
  Car,
  Droplets,
  FileText,
  Flame,
  KeyRound,
  Phone,
  Refrigerator,
  ShieldAlert,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import type { LabelIconName } from '@/types';

interface LabelIconProps {
  name: LabelIconName;
  className?: string;
  strokeWidth?: number;
}

export function LabelIcon({ name, className = 'h-5 w-5', strokeWidth = 2 }: LabelIconProps) {
  switch (name) {
    case 'droplets':
      return <Droplets className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'flame':
      return <Flame className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'zap':
      return <Zap className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'wifi':
      return <Wifi className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'car':
      return <Car className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'wrench':
      return <Wrench className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'refrigerator':
      return <Refrigerator className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'shield-alert':
      return <ShieldAlert className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'key-round':
      return <KeyRound className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'phone':
      return <Phone className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
    case 'file-text':
    default:
      return <FileText className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
  }
}
