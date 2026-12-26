import { Font, StyleSheet, Text, View } from '@react-pdf/renderer';

export type Letterhead = { schoolName: string; address: string; phone: string; email: string };

Font.register({
  family: 'Geist Mono',
  fonts: [
    { src: '/fonts/GeistMono-Regular.ttf', fontWeight: 400 },
    { src: '/fonts/GeistMono-Medium.ttf', fontWeight: 500 },
  ],
});

const longestWord = 24;

Font.registerHyphenationCallback((word) => (word.length > longestWord ? (word.match(/.{1,12}/g) ?? [word]) : [word]));

export const paper = StyleSheet.create({
  page: { fontFamily: 'Geist Mono', lineHeight: 1.3, color: '#0e0e10' },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  strong: { fontWeight: 500 },
  quiet: { color: '#55555c' },
  rule: { borderTopWidth: 0.75, borderTopColor: '#d0cfc7' },
  label: { flexGrow: 1, flexShrink: 1, flexBasis: 0 },
  amount: { textAlign: 'right' },
  well: { backgroundColor: '#f4f3ee', borderRadius: 6 },
});

const markColours = { Cancelled: '#d31f12', Copy: '#55555c' };

export function SchoolHeader({ school, size, document, mark = '' }: { school: Letterhead; size: number; document: string; mark?: 'Copy' | 'Cancelled' | '' }) {
  return (
    <View style={[paper.row, { gap: size }]}>
      <View style={paper.label}>
        <Text style={[paper.strong, { fontSize: size * 1.3, lineHeight: 1.4 }]}>{school.schoolName}</Text>
        <Text style={[paper.quiet, { fontSize: size * 0.9 }]}>{[school.address, school.phone, school.email].filter(Boolean).join(', ')}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: size * 0.4 }}>
        <Text style={paper.strong}>{document}</Text>
        {mark !== '' && (
          <Text
            style={{
              borderWidth: 0.75,
              borderColor: markColours[mark],
              color: markColours[mark],
              borderRadius: size,
              paddingHorizontal: size * 0.7,
              paddingVertical: size * 0.15,
              fontSize: size * 0.9,
            }}
          >
            {mark}
          </Text>
        )}
      </View>
    </View>
  );
}

export const PageNumbers = ({ size }: { size: number }) => (
  <Text
    fixed
    style={[paper.quiet, { position: 'absolute', bottom: size * 0.6, left: 0, right: 0, fontSize: size * 0.85, textAlign: 'center' }]}
    render={({ pageNumber, totalPages }) => (totalPages > 1 ? `Page ${pageNumber} of ${totalPages}` : '')}
  />
);
