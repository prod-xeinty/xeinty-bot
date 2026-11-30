import type { TDocumentDefinitions } from 'pdfmake/interfaces'

type License = {
  reference: string
  title: string
  seller: string
  buyer: string
  format: string
  date: string
  price: string
  terms: string
}

export async function downloadLicense(license: License) {
  const [{ default: pdfMake }, { default: fonts }] = await Promise.all([
    import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts'),
  ])
  pdfMake.addVirtualFileSystem(fonts)

  const rows = [
    ['Правообладатель', license.seller], ['Лицензиат', license.buyer],
    ['Тип лицензии', license.format], ['Дата сделки', license.date],
    ...(license.price ? [['Сумма', license.price]] : []),
  ]
  const document: TDocumentDefinitions = {
    info: { title: 'Лицензия · ' + license.title },
    pageSize: 'A4',
    pageMargins: [50, 48, 50, 58],
    defaultStyle: { font: 'Roboto', fontSize: 11, lineHeight: 1.24, color: '#212124' },
    footer: (page, count) => ({ text: 'XEINTY  ·  ' + license.reference + '  /  ' + page + ' из ' + count,
      margin: [50, 12, 50, 0], fontSize: 8, color: '#626267' }),
    content: [
      { text: 'XEINTY', bold: true, fontSize: 11, characterSpacing: 2.6, margin: [0, 0, 0, 20] },
      { text: 'Лицензия на использование бита', bold: true, fontSize: 25, lineHeight: 1.06 },
      { text: license.title, fontSize: 16, color: '#4e4e56', margin: [0, 7, 0, 22] },
      {
        layout: 'lightHorizontalLines',
        table: { widths: [130, '*'], dontBreakRows: true, body: rows.map(([label, value]) => [
          { text: label, bold: true, margin: [4, 5, 4, 5] }, { text: value, margin: [4, 5, 4, 5] },
        ]) },
      },
      { text: 'Согласованные условия', bold: true, fontSize: 14, margin: [0, 23, 0, 8] },
      { text: license.terms, margin: [0, 0, 0, 25] },
      { unbreakable: true, columns: [
        { text: '________________________\nПравообладатель', margin: [0, 8, 0, 0] },
        { text: '________________________\nЛицензиат', margin: [0, 8, 0, 0] },
      ] },
    ],
  }
  const name = license.title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').trim().slice(0, 85)
  await pdfMake.createPdf(document).download((name || 'XEINTY') + '-license.pdf')
}
