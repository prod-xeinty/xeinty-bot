import { notFound } from 'next/navigation';
import { INITIAL_PRODUCERS } from '@/lib/data';

export const dynamicParams = false;

export function generateStaticParams() {
  return INITIAL_PRODUCERS.map(({ id }) => ({ id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const item = INITIAL_PRODUCERS.find((entry) => entry.id === id);
  return { title: item ? item.name + ' | XEINTY' : 'XEINTY' };
}

export default async function DetailPage({ params }: Props) {
  const { id } = await params;
  if (!INITIAL_PRODUCERS.some((entry) => entry.id === id)) notFound();
  return null;
}
