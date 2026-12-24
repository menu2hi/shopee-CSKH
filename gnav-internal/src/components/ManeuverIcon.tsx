import React from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ManeuverDirection } from '../types/navigation';

interface Props {
  direction: ManeuverDirection;
  size?: number;
  color?: string;
}

export const ManeuverIcon: React.FC<Props> = ({
  direction,
  size = 34,
  color = '#FFFFFF',
}) => {
  let iconName: keyof typeof MaterialCommunityIcons.glyphMap = 'arrow-up-bold';

  switch (direction) {
    case 'left':
      iconName = 'arrow-left-top-bold';
      break;
    case 'slight_left':
      iconName = 'arrow-top-left-thick';
      break;
    case 'sharp_left':
      iconName = 'arrow-bottom-left-thick';
      break;
    case 'right':
      iconName = 'arrow-right-top-bold';
      break;
    case 'slight_right':
      iconName = 'arrow-top-right-thick';
      break;
    case 'sharp_right':
      iconName = 'arrow-bottom-right-thick';
      break;
    case 'uturn':
      iconName = 'arrow-u-left-bottom-bold';
      break;
    case 'roundabout':
      iconName = 'rotate-left';
      break;
    case 'arrive':
      iconName = 'flag-checkered';
      break;
    case 'straight':
    default:
      iconName = 'arrow-up-bold';
      break;
  }

  return <MaterialCommunityIcons name={iconName} size={size} color={color} />;
};
