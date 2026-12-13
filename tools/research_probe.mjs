const queries = [
  'TITLE_ABS:"cognitive training" AND TITLE_ABS:healthy',
  'TITLE_ABS:"video games" AND TITLE_ABS:cognition',
  'TITLE_ABS:"attention training" AND TITLE_ABS:healthy',
  'TITLE_ABS:"reaction time" AND TITLE_ABS:training',
];

for (const query of queries) {
  const url =
    'https://www.ebi.ac.uk/europepmc/webservices/rest/search?' +
    new URLSearchParams({ query, format: 'json', pageSize: '3', resultType: 'lite' });
  const response = await fetch(url);
  const data = await response.json();
  console.log(`\nQ ${query} hits=${data.hitCount}`);
  console.log((data.resultList?.result ?? []).map((item) => item.title));
}
