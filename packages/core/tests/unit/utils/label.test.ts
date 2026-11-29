import { describe, expect, it } from 'vitest';
import { hasLabelSeparator, segmentLabel } from '../../../src/utils/label';

describe('segmentLabel', () => {
  it('should drop the separator the reader keeps after a label', () => {
    // save-image-extended, Save Image (LoraManager), Save Animated WEBP
    expect(
      segmentLabel({ type: 'exifImageDescription', prefix: 'Workflow: ' }),
    ).toBe('Workflow');
    expect(
      segmentLabel({ type: 'exifImageDescription', prefix: 'Workflow:' }),
    ).toBe('Workflow');
    expect(segmentLabel({ type: 'exifMake', prefix: 'workflow:' })).toBe(
      'workflow',
    );
  });

  it('should give a bare label as it is', () => {
    expect(segmentLabel({ type: 'exifModel', prefix: 'prompt' })).toBe(
      'prompt',
    );
  });

  it('should give no label for a value without one', () => {
    expect(segmentLabel({ type: 'exifImageDescription' })).toBeUndefined();
    expect(segmentLabel({ type: 'exifUserComment' })).toBeUndefined();
  });
});

describe('hasLabelSeparator', () => {
  it('should tell a prefix as read from a bare label', () => {
    expect(hasLabelSeparator('Workflow: ')).toBe(true);
    expect(hasLabelSeparator('workflow:')).toBe(true);
    expect(hasLabelSeparator('Workflow')).toBe(false);
  });
});
