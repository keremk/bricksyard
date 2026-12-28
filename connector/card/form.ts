// The questions an AI app asks before it draws a model, and their answers in words.
export interface Option {
  label: string;
  note?: string;
}
export interface Question {
  id: string;
  question: string;
  options: Option[];
  // Labels chosen from the start
  suggested: string[];
  several?: boolean;
}
// Millimetres
export interface Table {
  width: number;
  depth: number;
}
export interface Form {
  number: number;
  title: string;
  understood: string;
  table: Table;
  questions: Question[];
}
export interface Answers {
  // Left out when any size will do
  table?: Table;
  choices: Record<string, string[]>;
}
export const metres = ({ width, depth }: Table) =>
  [width, depth].map((side) => (side / 10).toFixed(1)).join(' × ') + ' cm';
export const answered = ({ questions }: Form, { table, choices }: Answers) => [
  'Display space · ' + (table ? metres(table) : 'whatever fits the model'),
  ...questions.map(({ id, question }) => `${question} ${choices[id]?.join(', ') || 'You decide.'}`),
];
