import { ClipPath, Defs, Document, G, Image, LinearGradient, Page, Path, Rect, Stop, Svg, Text, View } from '@react-pdf/renderer';
import '@/shared/print/letterhead';
import { cardHeight, cardWidth, logo, makeIdCard, type IdCardContent } from './draw';

const Art = makeIdCard({ Svg, Defs, Clip: ClipPath, Gradient: LinearGradient, Stop, Group: G, Path, Rect, Text, Image: () => null }, 'Geist Mono');

const millimetre = 72 / 25.4;
const width = 54 * millimetre;
const height = (width * cardHeight) / cardWidth;
const perSheet = 9;
const unit = width / cardWidth;

const PrintedCard = ({ card }: { card: IdCardContent }) => (
  <View style={{ width, height }}>
    <Art card={card} width={width} />
    <Image src={logo.src} style={{ position: 'absolute', left: logo.x * unit, top: logo.y * unit, width: logo.size * unit, height: logo.size * unit }} />
  </View>
);

export function IdCardsPdf({ cards }: { cards: readonly IdCardContent[] }) {
  const [only] = cards;
  if (cards.length === 1 && only) {
    return (
      <Document title={`ID card, ${only.name}`} language="en">
        <Page size={[width, height]}>
          <PrintedCard card={only} />
        </Page>
      </Document>
    );
  }
  const sheets = Array.from({ length: Math.ceil(cards.length / perSheet) }, (_, sheet) => cards.slice(sheet * perSheet, (sheet + 1) * perSheet));
  return (
    <Document title="ID cards" language="en">
      {sheets.map((sheet, index) => (
        <Page key={index} size="A4" style={{ paddingTop: 34, paddingHorizontal: 50, flexDirection: 'row', flexWrap: 'wrap', gap: 14, alignContent: 'flex-start' }}>
          {sheet.map((card) => (
            <View key={card.key} style={{ width: width + 1, height: height + 1, borderWidth: 0.5, borderColor: '#d0cfc7' }} wrap={false}>
              <PrintedCard card={card} />
            </View>
          ))}
        </Page>
      ))}
    </Document>
  );
}
