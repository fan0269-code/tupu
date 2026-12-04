import type { RubricRow } from '../domain/types';

export function RubricTable({ rows }: { rows: RubricRow[] }) {
  return (
    <div className="rubric-scroll">
      <table className="rubric-table">
        <caption className="sr-only">精通度评估标准</caption>
        <thead>
          <tr>
            <th scope="col">能力维度</th>
            <th scope="col">合格</th>
            <th scope="col">熟练</th>
            <th scope="col">精通</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.criterion}>
              <th scope="row">{row.criterion}</th>
              <td>{row.pass}</td>
              <td>{row.proficient}</td>
              <td>{row.master}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
