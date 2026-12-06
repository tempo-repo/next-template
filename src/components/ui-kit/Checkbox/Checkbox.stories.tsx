import type { Meta } from '@storybook/nextjs-vite';
import clsx from 'clsx';
import { type ReactNode, useState } from 'react';

import { StoryBuilder } from '@/utils/storybook';

import { Checkbox } from './Checkbox';

export function TestComponent(): ReactNode {
  const [value, setValue] = useState(false);

  return (
    <>
      <Checkbox
        checked={value}
        onCheckedChange={v => setValue(v)}
      >
        <p>Check me</p>
      </Checkbox>
    </>
  );
}

const meta = {
  title: 'UI Kit / Checkbox',
  component: TestComponent,
  tags: ['autodoc'],
  parameters: {
    layout: 'centered',
  },
} satisfies Meta<typeof Checkbox>;

export default meta;

const builder = new StoryBuilder().defineMeta(meta).defineSharedProps({});

export const Default = builder.buildStory({});
