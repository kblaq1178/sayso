import { StatusPill } from "@/components/StatusPill";
import { HashValue } from "@/components/HashValue";
import type { SubnetRecord } from "@/lib/types";

export function SubnetExecution({ rows }: { rows: SubnetRecord[] }) {
  return (
    <>
      <div className="subnet-cards stagger">
        {rows.map((row) => (
          <article className="subnet-card" key={row.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong className="micro">
                {row.name} · SN{row.netuid}
              </strong>
              <StatusPill value={row.status} />
            </div>
            <p className="muted">{row.role}</p>
            <p>{row.detail}</p>
            <p className="micro">{row.latencyMs == null ? "Latency —" : `${row.latencyMs} ms`}</p>
            <div className="well hash-row">
              <span className="micro">Input SHA-256</span>
              <HashValue value={row.inputSha256} />
            </div>
            <div className="well hash-row">
              <span className="micro">Output SHA-256</span>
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
                  <span className="micro">{row.name} · SN{row.netuid}</span>
                  <div className="muted">{row.role}</div>
                  <div className="muted">{row.detail}</div>
                </td>
                <td>
                  <StatusPill value={row.status} />
                </td>
                <td className="micro">{row.latencyMs == null ? "—" : `${row.latencyMs} ms`}</td>
                <td>
                  <div className="well">
                    <HashValue value={row.inputSha256} />
                  </div>
                </td>
                <td>
                  <div className="well">
                    <HashValue value={row.outputSha256} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
