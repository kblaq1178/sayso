import { StatusPill } from "@/components/StatusPill";
import { HashValue } from "@/components/HashValue";
import type { SubnetRecord } from "@/lib/types";

export function SubnetExecution({ rows }: { rows: SubnetRecord[] }) {
  return (
    <>
      <div className="subnet-cards">
        {rows.map((row) => (
          <article className="subnet-card" key={row.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>
                {row.name} · SN{row.netuid}
              </strong>
              <StatusPill value={row.status} />
            </div>
            <p className="muted">{row.role}</p>
            <p>{row.detail}</p>
            <p className="muted">{row.latencyMs == null ? "Latency —" : `${row.latencyMs} ms`}</p>
            <div className="hash-row">
              <span className="muted">Input SHA-256</span>
              <HashValue value={row.inputSha256} />
            </div>
            <div className="hash-row">
              <span className="muted">Output SHA-256</span>
              <HashValue value={row.outputSha256} />
            </div>
          </article>
        ))}
      </div>
      <div className="table-wrap subnet-table">
        <table className="table">
          <thead>
            <tr>
              <th>Subnet</th>
              <th>Status</th>
              <th>Latency</th>
              <th>Input SHA-256</th>
              <th>Output SHA-256</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td className="subnet-name">
                  {row.name} · SN{row.netuid}
                  <div className="muted">{row.role}</div>
                  <div className="muted">{row.detail}</div>
                </td>
                <td>
                  <StatusPill value={row.status} />
                </td>
                <td>{row.latencyMs == null ? "—" : `${row.latencyMs} ms`}</td>
                <td>
                  <HashValue value={row.inputSha256} />
                </td>
                <td>
                  <HashValue value={row.outputSha256} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
