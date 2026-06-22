import React from 'react';
import { StyleSheet, type TextProps as RNTextProps, type StyleProp, type TextStyle } from 'react-native';
import type { VariantProps } from '@gluestack-ui/utils/nativewind-utils';
import { textStyle } from './styles';

type ITextProps = RNTextProps &
  VariantProps<typeof textStyle> & {
    onPress?: React.MouseEventHandler<HTMLSpanElement>;
  };

const Text = React.forwardRef<React.ComponentRef<'span'>, ITextProps>(
  function Text(
    {
      className,
      isTruncated,
      bold,
      underline,
      strikeThrough,
      size = 'md',
      sub,
      italic,
      highlight,
      onPress,
      onClick,
      style,
      allowFontScaling: _allowFontScaling,
      selectable: _selectable,
      ellipsizeMode: _ellipsizeMode,
      numberOfLines: _numberOfLines,
      maxFontSizeMultiplier: _maxFontSizeMultiplier,
      minimumFontScale: _minimumFontScale,
      suppressHighlighting: _suppressHighlighting,
      textBreakStrategy: _textBreakStrategy,
      android_hyphenationFrequency: _androidHyphenationFrequency,
      lineBreakStrategyIOS: _lineBreakStrategyIOS,
      ...props
    }: { className?: string; style?: StyleProp<TextStyle> } & ITextProps,
    ref
  ) {
    return (
      <span
        className={textStyle({
          isTruncated: isTruncated as boolean,
          bold: bold as boolean,
          underline: underline as boolean,
          strikeThrough: strikeThrough as boolean,
          size,
          sub: sub as boolean,
          italic: italic as boolean,
          highlight: highlight as boolean,
          class: className,
        })}
        style={StyleSheet.flatten(style) as React.CSSProperties | undefined}
        {...props}
        onClick={onClick ?? onPress}
        ref={ref}
      />
    );
  }
);

Text.displayName = 'Text';

export { Text };
