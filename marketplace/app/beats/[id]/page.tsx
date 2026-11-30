import { notFound } from 'next/navigation';
import { INITIAL_BEATS } from '@/lib/data';

export const dynamicParams = false;

export function generateStaticParams() {
  return INITIAL_BEATS.map(({ id }) => ({ id }));
}

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const { id } = await params;
  const item = INITIAL_BEATS.find((entry) => entry.id === id);
  return { title: item ? item.title + ' | XEINTY' : 'XEINTY' };
}

export default async function DetailPage({ params }: Props) {
  const { id } = await params;
  if (!INITIAL_BEATS.some((entry) => entry.id === id)) notFound();
  return null;
}
