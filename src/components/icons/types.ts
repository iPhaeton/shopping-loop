export type IconProps = {
  color: string;
  size?: number;
};

export type ChevronDirection = 'right' | 'left' | 'down' | 'up';

export type ChevronIconProps = IconProps & { direction?: ChevronDirection };

export type CloudPuffProps = { color: string; width?: number; height?: number };

export type GoogleIconProps = { size?: number };
