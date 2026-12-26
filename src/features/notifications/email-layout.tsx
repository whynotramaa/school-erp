import { Body, Column, Container, Head, Heading, Html, Link, Preview, Row, Section, Text } from '@react-email/components';
import type { ReactNode } from 'react';

export type School = { schoolName: string; address: string; phone: string; email: string };

const font = 'Haffer, ui-sans-serif, system-ui, -apple-system, "Segoe UI", Helvetica, Arial, sans-serif';

const darkMode = `
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media (prefers-color-scheme: dark) {
    .ground, .ground > table > tbody > tr > td { background-color: #161618 !important; }
    .panel { background-color: #1b1b1e !important; border-color: #2b2b30 !important; }
    .rule { border-color: #2b2b30 !important; }
    .ink { color: #f3f3f4 !important; }
    .quiet { color: #a3a3ab !important; }
    .accent { background-color: #7884ff !important; color: #0a0b1a !important; }
    .bad { background-color: #2b1312 !important; color: #ff6b5e !important; }
    .ok { background-color: #10261b !important; color: #4cc38a !important; }
  }
  @media (max-width: 480px) {
    .inset { padding-left: 20px !important; padding-right: 20px !important; }
  }
`;

const inset = { padding: '0 32px' };
const small = { margin: '0', fontSize: '14px', lineHeight: '22px', color: '#55555c' };

export const Line = ({ children }: { children: ReactNode }) => (
  <Text className="ink" style={{ margin: '0 0 16px', fontSize: '16px', lineHeight: '25px', color: '#0e0e10' }}>
    {children}
  </Text>
);

const tones = {
  bad: { backgroundColor: '#fdecea', color: '#cf2a1d' },
  ok: { backgroundColor: '#e8f6ee', color: '#0a7a46' },
};

export const Status = ({ tone, children }: { tone: keyof typeof tones; children: string }) => (
  <span
    className={tone}
    style={{ ...tones[tone], display: 'inline-block', padding: '2px 10px', borderRadius: '999px', fontSize: '14px', lineHeight: '20px', fontWeight: 500 }}
  >
    {children}
  </span>
);

export const Details = ({ items }: { items: readonly { label: string; value: ReactNode }[] }) => (
  <Section style={{ margin: '0 0 20px' }}>
    {items.map((item) => (
      <Row key={item.label} className="rule" style={{ borderTop: '1px solid #e4e3dc' }}>
        <Column className="quiet" style={{ ...small, width: '88px', padding: '11px 12px 11px 0', verticalAlign: 'top' }}>
          {item.label}
          <span style={{ display: 'none' }}>: </span>
        </Column>
        <Column className="ink" style={{ ...small, padding: '11px 0', fontSize: '15px', color: '#0e0e10' }}>
          {item.value}
        </Column>
      </Row>
    ))}
  </Section>
);

export const Action = ({ href, children }: { href: string; children: string }) => (
  <>
    <Section style={{ margin: '4px 0 20px' }}>
      <Link
        href={href}
        className="accent"
        style={{
          display: 'inline-block',
          padding: '12px 20px',
          borderRadius: '10px',
          backgroundColor: '#3a4bff',
          color: '#ffffff',
          fontSize: '15px',
          lineHeight: '20px',
          fontWeight: 500,
          textDecoration: 'none',
        }}
      >
        {children}
      </Link>
    </Section>
    <Text className="quiet" style={{ ...small, margin: '0 0 16px', wordBreak: 'break-all' }}>
      If the button does not work, open {href}
    </Text>
  </>
);

export function EmailLayout({ title, preview, school, children }: { title: string; preview: string; school: School; children: ReactNode }) {
  return (
    <Html lang="en">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <style>{darkMode}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Body className="ground" style={{ margin: 0, padding: '24px 12px', backgroundColor: '#f4f3ee', fontFamily: font }}>
        <Container
          className="panel"
          style={{ maxWidth: '520px', width: '100%', backgroundColor: '#fdfcf9', border: '1px solid #e4e3dc', borderRadius: '14px' }}
        >
          <Section className="inset" style={{ ...inset, paddingTop: '24px' }}>
            <Row>
              <Column style={{ width: '40px' }}>
                <div
                  className="accent tile"
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '7px',
                    backgroundColor: '#3a4bff',
                    color: '#ffffff',
                    fontSize: '15px',
                    lineHeight: '28px',
                    fontWeight: 500,
                    textAlign: 'center',
                  }}
                >
                  K
                </div>
              </Column>
              <Column className="ink" style={{ fontSize: '15px', lineHeight: '20px', fontWeight: 500, color: '#0e0e10' }}>
                {school.schoolName}
              </Column>
            </Row>
          </Section>
          <Section className="inset" style={{ ...inset, paddingTop: '28px', paddingBottom: '12px' }}>
            <Heading
              as="h1"
              className="ink"
              style={{ margin: '0 0 16px', fontSize: '24px', lineHeight: '30px', letterSpacing: '-0.02em', fontWeight: 500, color: '#0e0e10' }}
            >
              {title}
            </Heading>
            {children}
          </Section>
          <Section className="rule inset" style={{ ...inset, borderTop: '1px solid #e4e3dc', paddingTop: '16px', paddingBottom: '20px' }}>
            <Text className="quiet" style={small}>
              {school.address}
            </Text>
            {school.phone && (
              <Text className="quiet" style={small}>
                Phone{' '}
                <Link className="quiet" href={`tel:${school.phone.replace(/[^\d+]/g, '')}`} style={{ color: '#55555c', textDecoration: 'underline' }}>
                  {school.phone}
                </Link>
              </Text>
            )}
            {school.email && (
              <Text className="quiet" style={small}>
                Email{' '}
                <Link className="quiet" href={`mailto:${school.email}`} style={{ color: '#55555c', textDecoration: 'underline' }}>
                  {school.email}
                </Link>
              </Text>
            )}
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
