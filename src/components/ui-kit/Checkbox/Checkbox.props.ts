import type { VariableProps } from 'xenopomp-essentials';

export interface CheckboxProps extends VariableProps<'div'> {
  checked?: boolean;
  onCheckedChange?: (newValue: boolean) => void;
}
