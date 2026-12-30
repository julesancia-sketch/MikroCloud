import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCodeStyle,
  getBadgeStyle,
  getVoucherBodyLayout,
  hexToRgba,
  resolveVoucherColors,
} from './voucherLayout';

test('getVoucherBodyLayout returns qr-split when QR is shown', () => {
  assert.equal(getVoucherBodyLayout(true, 'same'), 'qr-split');
  assert.equal(getVoucherBodyLayout(true, 'separate'), 'qr-split');
});

test('getVoucherBodyLayout adapts to centered layouts when QR is hidden', () => {
  assert.equal(getVoucherBodyLayout(false, 'same'), 'centered-single');
  assert.equal(getVoucherBodyLayout(false, 'separate'), 'centered-split');
});

test('computeCodeStyle boosts font size and tracking when QR code is disabled', () => {
  const withQr = computeCodeStyle('WIFI-500', '80mm', 3, 16, true, true);
  const withoutQr = computeCodeStyle('WIFI-500', '80mm', 3, 16, true, false);

  assert.ok(parseFloat(withoutQr.fontSize) > parseFloat(withQr.fontSize));
  assert.equal(withQr.fontSize, '14.5px');
  assert.equal(withoutQr.fontSize, '17px');
  assert.equal(withoutQr.letterSpacing, '0.06em');
});

test('computeCodeStyle respects narrow formats and clamps very long codes', () => {
  const narrowShort = computeCodeStyle('1234', '58mm', 3, 16, true, false);
  const narrowLong = computeCodeStyle('ABCDEFGHIJKLMN', '58mm', 3, 16, true, false);
  const fixedNoQr = computeCodeStyle('WIFI-500', '80mm', 3, 16, false, false);

  assert.equal(narrowShort.fontSize, '15.5px');
  assert.equal(narrowShort.letterSpacing, '0.1em');
  assert.equal(narrowLong.fontSize, '11.5px');
  assert.equal(fixedNoQr.fontSize, '18px');
});

test('hexToRgba handles 6-digit, 3-digit, and invalid values safely', () => {
  assert.equal(hexToRgba('#0B5CAD', 0.08), 'rgba(11, 92, 173, 0.08)');
  assert.equal(hexToRgba('#f0a', 0.5), 'rgba(255, 0, 170, 0.5)');
  assert.equal(hexToRgba('invalid', 0.2), 'rgba(11, 92, 173, 0.2)');
});

test('resolveVoucherColors matches rule price when colorByPrice is enabled', () => {
  const template = {
    colorByPrice: true,
    accentColor: '#111111',
    headerBgColor: '#222222',
    headerTextColor: '#FFFFFF',
    priceColors: [
      {
        price: 500,
        label: 'Bleu',
        accentColor: '#0B5CAD',
        headerBgColor: '#0B5CAD',
        headerTextColor: '#FFFFFF',
      },
    ],
  };

  assert.equal(resolveVoucherColors(template, 500).accentColor, '#0B5CAD');
  assert.equal(resolveVoucherColors(template, 999).accentColor, '#111111');
  assert.equal(
    resolveVoucherColors({ ...template, colorByPrice: false }, 500).accentColor,
    '#111111'
  );
});

test('getBadgeStyle adapts contrast when accent matches header background', () => {
  assert.deepEqual(getBadgeStyle('#0B5CAD', '#0B5CAD', '#FFFFFF'), {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    color: '#FFFFFF',
  });
  assert.deepEqual(getBadgeStyle('#F1F5F9', '#F1F5F9', '#0F172A'), {
    backgroundColor: 'rgba(15, 23, 42, 0.12)',
    color: '#0F172A',
  });
  assert.deepEqual(getBadgeStyle('#0B5CAD', '#0F172A', '#FFFFFF'), {
    backgroundColor: '#0B5CAD',
    color: '#FFFFFF',
  });
});
