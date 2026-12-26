import type { Metadata } from 'next';
import Link from 'next/link';
import { currentYear, listSections } from '@/features/school/queries';
import { sectionCards } from '@/features/students/cards';
import { sectionOptions } from '@/features/students/fields';
import { requirePage } from '@/shared/access/session';
import { IdCard } from '@/shared/id-card/id-card';
import { PrintIdCards } from '@/shared/id-card/print-id-cards';
import { Filters } from '@/shared/layout/filters';
import { readQuery, type SearchParams } from '@/shared/layout/query';
import { StudentsNav } from '@/shared/layout/sections-nav';
import { Card } from '@/shared/ui/card';
import { Empty } from '@/shared/ui/empty';
import { Page, PageHeader } from '@/shared/ui/page';

export const metadata: Metadata = { title: 'ID cards' };

export default async function CardsPage({ searchParams }: { searchParams: SearchParams }) {
  const actor = await requirePage('students.manage');
  const query = await readQuery(searchParams);
  const year = await currentYear();
  const sections = year ? await listSections(year.id) : [];
  const section = sections.find(({ id }) => id === query('section')) ?? sections[0];
  const cards = section ? await sectionCards(actor, section.id) : [];
  return (
    <Page>
      <PageHeader
        back={{ href: '/students', label: 'Students' }}
        title="ID cards"
        note={section ? `${section.label}, ${cards.length} cards. The colour shows the class.` : 'Add classes in Settings first.'}
        actions={cards.length > 0 && <PrintIdCards cards={cards} label={`Print all ${cards.length}`} name={`id-cards-${section?.label ?? ''}`} />}
      />
      <StudentsNav />
      <Filters path="/students/cards" fields={[{ name: 'section', label: 'Class', kind: 'select', options: sectionOptions(sections), value: section?.id ?? '' }]} />
      {cards.length === 0 ? (
        <Card>
          <Empty title="No cards yet">Admit students to this class and their cards appear here.</Empty>
        </Card>
      ) : (
        <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
          {cards.map((card) => (
            <li key={card.key}>
              <Link href={`/students/${card.key}`} className="block rounded-[24px]">
                <IdCard card={card} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
