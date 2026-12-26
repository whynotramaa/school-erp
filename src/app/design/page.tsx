import './design.css';
import { cn } from 'cn';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { HeadCount } from '@/shared/charts/head-count';
import { ScoreRing } from '@/shared/charts/score-ring';
import { TaskSteps } from '@/shared/charts/task-steps';
import { TinyBar } from '@/shared/charts/tiny-bar';
import { Alert } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Bars } from '@/shared/ui/bars';
import { BrandMark } from '@/shared/ui/brand-mark';
import { Button } from '@/shared/ui/button';
import { Card, CardHeader } from '@/shared/ui/card';
import { Empty } from '@/shared/ui/empty';
import { Icon, iconNames } from '@/shared/ui/icon';
import { Meter } from '@/shared/ui/meter';
import { NavBar, type NavItem } from '@/shared/ui/nav-bar';
import { Page, PageHeader } from '@/shared/ui/page';
import { Progress } from '@/shared/ui/progress';
import { Skeleton } from '@/shared/ui/skeleton';
import { Stat } from '@/shared/ui/stat';
import { Switch } from '@/shared/ui/switch';
import { SyncStatus } from '@/shared/ui/sync-status';
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/shared/ui/table';
import { Tabs } from '@/shared/ui/tabs';
import {
  AttendanceSample,
  DialogSample,
  FormSample,
  HoldSample,
  MenuSample,
  MorphSample,
  PanelSample,
  RangeSample,
  StepsSample,
  SyncSample,
  ToastSample,
} from './samples';

export const metadata: Metadata = { title: 'Design system' };

const navigation: readonly NavItem[] = [
  { href: '/design', label: 'Home', icon: 'home' },
  { href: '/design#foundations', label: 'Foundations', icon: 'classes' },
  { href: '/design#icons', label: 'Icons', icon: 'scan' },
  { href: '/design#actions', label: 'Actions', icon: 'approve' },
  { href: '/design#inputs', label: 'Inputs', icon: 'edit' },
  { href: '/design#overlays', label: 'Overlays', icon: 'exams' },
  { href: '/design#feedback', label: 'Feedback', icon: 'emails' },
  { href: '/design#data', label: 'Data', icon: 'reports' },
];

const typeScale = [
  { name: 'Display', className: 'text-xl md:text-2xl font-medium', size: '56 / 1.0', sample: 'Term one begins' },
  { name: 'Title', className: 'text-xl font-medium', size: '32 / 1.1', sample: 'Collect fees' },
  { name: 'Heading', className: 'text-lg font-medium', size: '20 / 1.3', sample: 'Unpaid invoices' },
  { name: 'Body', className: 'text-base', size: '15 / 1.55', sample: 'Paid in cash at the office' },
  { name: 'UI', className: 'text-sm font-medium', size: '14 / 500', sample: 'Record payment' },
  { name: 'Caption', className: 'text-xs text-faint', size: '12.5 / 1.55', sample: 'Due 1 Magh 2083' },
];

const colours = [
  ['Background', '--bg', 'Page and cards'],
  ['Surface 2', '--bg2', 'Sidebar, table head'],
  ['Surface 3', '--bg3', 'Hover, wells'],
  ['Line', '--line', 'Hairlines'],
  ['Ink', '--ink', 'Text, main button'],
  ['Ink 2', '--ink2', 'Second line'],
  ['Cobalt', '--acc', 'The one signal'],
  ['Cobalt soft', '--acc-soft', 'Selected, info'],
  ['Green', '--ok', 'Finished'],
  ['Amber', '--warn', 'Waiting'],
  ['Red', '--bad', 'Failed, removal'],
];

const spacing = [4, 8, 12, 16, 20, 24, 32, 48, 64];
const corners = [7, 10, 14, 20];

const iconLabel = (name: string) => {
  const words = name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`);
  return words.charAt(0).toUpperCase() + words.slice(1);
};

const dues = [
  { roll: 14, name: 'Aarav Shrestha', room: 'Class 8', tuition: '1,200', transport: '500', waiver: '0', due: '1,700' },
  { roll: 7, name: 'Sneha Shrestha', room: 'Class 5', tuition: '1,000', transport: '500', waiver: '0', due: '1,500' },
  { roll: 22, name: 'Nirav Shrestha', room: 'Class 2', tuition: '900', transport: '500', waiver: '−900', due: '500' },
];

function Block({ id, title, note, children }: { id: string; title: string; note: string; children: ReactNode }) {
  return (
    <section className="sec" id={id}>
      <header>
        <h2>{title}</h2>
        <p>{note}</p>
      </header>
      <div className="spec-grid">{children}</div>
    </section>
  );
}

function Spec({ title, note, width, layout, foot, children }: { title: string; note?: string; width?: 'w3' | 'w6' | 'w8' | 'w12'; layout?: 'col' | 'l'; foot?: string; children: ReactNode }) {
  return (
    <div className={cn('spec', width)}>
      <div className="lab">
        <b>{title}</b>
        <span>{note}</span>
      </div>
      <div className={cn('demo', layout)}>{children}</div>
      {foot && <div className="note">{foot}</div>}
    </div>
  );
}

export default function DesignPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return (
    <>
      <NavBar items={navigation} current="/design" status={<SyncStatus compact align="end" state="synced" />} />
      <Page>
        <PageHeader display title="Design system" note="Tether, fitted to the school. Haffer XH, one cobalt signal and hairline rules. Every name and amount here is invented." />

        <Block id="foundations" title="Foundations" note="Neutral surfaces carry the work. Cobalt marks the one action a screen exists for, so it never competes with itself.">
          <Spec title="Type" note="Haffer XH, 400 and 500" width="w8" layout="col">
            {typeScale.map((step) => (
              <div key={step.name} className="grid grid-cols-[64px_minmax(0,1fr)] items-baseline gap-4 md:grid-cols-[64px_minmax(0,1fr)_88px]">
                <span className="text-xs text-faint">{step.name}</span>
                <span className={step.className}>{step.sample}</span>
                <span className="text-right text-xs text-faint tabular-nums max-md:hidden">{step.size}</span>
              </div>
            ))}
          </Spec>
          <Spec title="Brand" note="App icon and letter">
            <BrandMark size={80} />
            <BrandMark mark="letter" size={80} />
          </Spec>
          <Spec title="Colour" note="Light and dark share these names" width="w12">
            <ul className="swatches">
              {colours.map(([name, token, use]) => (
                <li key={token}>
                  <i style={{ background: `var(${token})` }} />
                  <p>
                    {name}
                    <small>{use}</small>
                  </p>
                </li>
              ))}
            </ul>
          </Spec>
          <Spec title="Spacing" note="4 to 64" width="w8" layout="col">
            {spacing.map((step) => (
              <div key={step} className="flex items-center gap-4 text-xs text-faint tabular-nums">
                <span className="w-6 text-right">{step}</span>
                <span className="h-2 rounded-sm bg-accent" style={{ width: step * 3 }} />
              </div>
            ))}
          </Spec>
          <Spec title="Radius" note="7, 10, 14, 20" foot="An inner corner is the outer corner minus the padding.">
            {corners.map((corner) => (
              <span key={corner} className="grid size-16 place-items-center border border-input bg-card text-xs text-muted-foreground tabular-nums" style={{ borderRadius: corner }}>
                {corner}
              </span>
            ))}
          </Spec>
        </Block>

        <Block id="icons" title="Icons" note="A 24px grid with a 1.5px stroke and round joins. Each icon has one meaning, and each meaning has one icon.">
          <Spec title="The set" note={`${iconNames.length} icons`} width="w12">
            <ul className="ic-list">
              {iconNames.map((name) => (
                <li key={name}>
                  <Icon name={name} />
                  {iconLabel(name)}
                </li>
              ))}
            </ul>
          </Spec>
        </Block>

        <Block id="actions" title="Actions" note="Graphite is the default. States change in place, and each button is already as wide as its longest label.">
          <Spec title="Buttons" note="One cobalt button for each screen" width="w8">
            <Button>Record payment</Button>
            <Button variant="accent">
              <Icon name="add" />
              Admit student
            </Button>
            <Button variant="secondary">Export</Button>
            <Button variant="ghost">Cancel</Button>
            <Button variant="destructive">Remove</Button>
            <Button variant="link">View ledger</Button>
            <Button disabled>Issue invoices</Button>
          </Spec>
          <Spec title="Sizes" note="30, 36, 44">
            <Button size="sm">Small</Button>
            <Button>Default</Button>
            <Button size="lg">Large</Button>
          </Spec>
          <Spec title="Button to result" note="Saves, then fails">
            <MorphSample />
          </Spec>
          <Spec title="Hold to confirm" note="1.5 seconds" foot="For reversals. Letting go early cancels.">
            <HoldSample />
          </Spec>
          <Spec title="Icon buttons" note="Each has a tooltip">
            <Button variant="ghost" size="icon" aria-label="Print">
              <Icon name="print" />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Download">
              <Icon name="download" />
            </Button>
            <Button variant="ghost" size="icon" aria-label="Send">
              <Icon name="send" />
            </Button>
            <Button variant="secondary" size="icon" aria-label="More">
              <Icon name="more" />
            </Button>
          </Spec>
        </Block>

        <Block id="inputs" title="Inputs" note="Errors take the place of the hint, on a line that is already there. Save the empty form to see one.">
          <Spec title="Payment form" width="w8" layout="col">
            <FormSample />
          </Spec>
          <Spec title="Switches" layout="col">
            <Switch label="Email parents about absence" defaultChecked />
            <Switch label="Show marks to families" />
            <Switch label="Charge transport" defaultChecked />
          </Spec>
          <Spec title="Period and total" note="Digits roll" layout="col">
            <RangeSample />
          </Spec>
          <Spec title="Tabs" width="w8" layout="col">
            <Tabs
              label="Student"
              tabs={[
                { value: 'overview', label: 'Overview', content: 'Class 8, roll 14. Joined in Baisakh 2079.' },
                { value: 'fees', label: 'Fees', content: '₹1,700 due on 1 Magh 2083.' },
                { value: 'attendance', label: 'Attendance', content: 'Present on 42 of 44 days this term.' },
              ]}
            />
          </Spec>
        </Block>

        <Block id="overlays" title="Overlays" note="Only things that float cast a shadow. Each one leaves faster than it arrived.">
          <Spec title="Dialog" note="Confirm a removal">
            <DialogSample />
          </Spec>
          <Spec title="Drawer" note="Detail beside a list">
            <PanelSample side="right" />
          </Spec>
          <Spec title="Sheet" note="Drag the handle down">
            <PanelSample side="bottom" />
          </Spec>
          <Spec title="Menu" note="Grows from its button">
            <MenuSample />
          </Spec>
          <Spec title="Toasts" note="Stack, hover, swipe" width="w8">
            <ToastSample />
          </Spec>
        </Block>

        <Block id="feedback" title="Feedback" note="A colour never speaks alone. Every status shows its word.">
          <Spec title="Status pills" note="One colour and icon for each meaning" width="w8">
            <Badge>Holiday</Badge>
            <Badge variant="done">Active</Badge>
            <Badge variant="sent">Sent</Badge>
            <Badge variant="waiting">Not submitted</Badge>
            <Badge variant="draft">Draft</Badge>
            <Badge variant="missing">Missing</Badge>
            <Badge variant="queued">Getting ready</Badge>
            <Badge variant="scheduled">Scheduled</Badge>
            <Badge variant="invited">Invited</Badge>
            <Badge variant="progress">Syncing</Badge>
            <Badge variant="reviewing">Likely duplicate</Badge>
            <Badge variant="paused">Waiting for you</Badge>
            <Badge variant="graduated">Graduated</Badge>
            <Badge variant="reversed">Reversed</Badge>
            <Badge variant="cancelled">Cancelled</Badge>
            <Badge variant="locked">Off</Badge>
            <Badge variant="problem">Overdue</Badge>
            <Badge variant="priority">High priority</Badge>
          </Spec>
          <Spec title="Sync status" note="Width is reserved">
            <SyncSample />
          </Spec>
          <Spec title="Loading" width="w12" layout="col">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-1/2" />
            <Progress label="Importing students" value={64} />
            <Progress label="Preparing invoices" />
          </Spec>
          <Spec title="Alerts" width="w8" layout="col">
            <Alert title="Invoices go out on 1 Magh">Check the fee table before then.</Alert>
            <Alert variant="waiting" title="Three classes are not marked">Attendance closes at 11:00.</Alert>
            <Alert variant="problem" title="Two payments did not sync">Open them to choose which amount is right.</Alert>
          </Spec>
          <Spec title="Empty state">
            <Empty title="No expenses yet" action={<Button size="sm">Record expense</Button>}>
              Expenses you record this month appear here.
            </Empty>
          </Spec>
          <Spec title="Steps" note="Admission" width="w6" layout="col">
            <StepsSample />
          </Spec>
          <Spec title="Meter" note="Seats filled, Class 8" width="w6" layout="col">
            <p className="flex justify-between text-sm">
              <span>38 of 40 seats</span>
              <span className="text-waiting-foreground">2 left</span>
            </p>
            <Meter label="Seats filled" value={38} max={40} hot />
          </Spec>
        </Block>

        <Block id="data" title="Data" note="Amounts sit on the right and line up on the digit. Each subject keeps its own pastel.">
          <div className="col-span-full md:col-span-6 lg:col-span-3">
            <Stat label="Collected" tone="mint" icon="fees" value={318500} change={{ text: '12.4%', direction: 'up', good: true }} />
          </div>
          <div className="col-span-full md:col-span-6 lg:col-span-3">
            <Stat label="Present today" tone="sky" icon="attendance" value={412} change={{ text: '9 more', direction: 'up', good: true }} />
          </div>
          <div className="col-span-full md:col-span-6 lg:col-span-3">
            <Stat label="Families owing" tone="honey" icon="students" value={63} change={{ text: '7 fewer', direction: 'down', good: true }} />
          </div>
          <div className="col-span-full md:col-span-6 lg:col-span-3">
            <Stat label="Spent" tone="peach" icon="expenses" value={84200} change={{ text: '3.1%', direction: 'up', good: false }} />
          </div>
          <div className="col-span-full">
            <Card>
              <CardHeader title="Shrestha family" note="Poush 2083" action={<Badge variant="problem">Overdue</Badge>} />
              <Table>
                <TableHeader>
                  <tr>
                    <TableHead>Roll</TableHead>
                    <TableHead>Student</TableHead>
                    <TableHead className="hidden md:table-cell">Class</TableHead>
                    <TableHead numeric className="hidden md:table-cell">
                      Tuition
                    </TableHead>
                    <TableHead numeric className="hidden md:table-cell">
                      Transport
                    </TableHead>
                    <TableHead numeric className="hidden md:table-cell">
                      Waiver
                    </TableHead>
                    <TableHead numeric>Due, ₹</TableHead>
                  </tr>
                </TableHeader>
                <TableBody>
                  {dues.map((row) => (
                    <TableRow key={row.roll}>
                      <TableCell className="text-faint tabular-nums">{row.roll}</TableCell>
                      <TableCell className="font-medium">{row.name}</TableCell>
                      <TableCell className="hidden md:table-cell">{row.room}</TableCell>
                      <TableCell numeric className="hidden md:table-cell">
                        {row.tuition}
                      </TableCell>
                      <TableCell numeric className="hidden md:table-cell">
                        {row.transport}
                      </TableCell>
                      <TableCell numeric className="hidden md:table-cell">
                        {row.waiver}
                      </TableCell>
                      <TableCell numeric>{row.due}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell />
                    <TableCell>Total</TableCell>
                    <TableCell className="hidden md:table-cell" />
                    <TableCell numeric className="hidden md:table-cell">
                      3,100
                    </TableCell>
                    <TableCell numeric className="hidden md:table-cell">
                      1,500
                    </TableCell>
                    <TableCell numeric className="hidden md:table-cell">
                      −900
                    </TableCell>
                    <TableCell numeric>3,700</TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </Card>
          </div>
          <div className="col-span-full lg:col-span-6">
            <AttendanceSample />
          </div>
          <Spec title="Four forms" note="Money, people, tasks, score" width="w6" layout="col">
            <TinyBar value={64} max={100} tone="mint" />
            <HeadCount present={37} absent={3} />
            <TaskSteps done={3} total={5} />
            <ScoreRing value={68} max={100} />
          </Spec>
          <Spec title="Expenses by category" note="₹, this month" width="w6" layout="col">
            <Bars
              tone="peach"
              items={[
                { label: 'Salaries', value: 46000 },
                { label: 'Transport', value: 18500 },
                { label: 'Repairs', value: 9200 },
                { label: 'Stationery', value: 6100 },
                { label: 'Power', value: 4400 },
              ]}
            />
          </Spec>
        </Block>
      </Page>
    </>
  );
}
