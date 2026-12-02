// [Breakdown 1.2.1] Table of all services with edit and activate/deactivate actions
import { formatDays } from './serviceUtils';

export default function ServiceList({ services, loading, onEdit, onToggleStatus }) {
  return (
    <section className="services-list-card">
      <div className="services-section-heading">
        <div>
          <h2>Service List</h2>
          <p>All services configured in the tourism system.</p>
        </div>
      </div>

      {loading ? (
        <div className="services-empty">Loading services...</div>
      ) : services.length === 0 ? (
        <div className="services-empty">
          No services found. Click “Add Service” to create one.
        </div>
      ) : (
        <div className="services-table-scroll">
          <table className="services-table">
            <thead>
              <tr>
                <th>Service</th>
                <th>Operating Days</th>
                <th>Hours</th>
                <th>Duration</th>
                <th>Capacity</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {services.map((service) => {
                const active = Number(service.active) === 1;
                return (
                  <tr key={service.id}>
                    <td><strong>{service.name}</strong></td>
                    <td>{formatDays(service.operating_days)}</td>
                    <td>
                      {String(service.open_time).slice(0, 5)} –{' '}
                      {String(service.close_time).slice(0, 5)}
                    </td>
                    <td>{service.slot_minutes} min</td>
                    <td>{service.capacity}</td>
                    <td>
                      <span className={`services-status ${active ? 'active' : 'inactive'}`}>
                        {active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="services-row-actions">
                        <button type="button" onClick={() => onEdit(service)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className={active ? 'deactivate' : 'activate'}
                          onClick={() => onToggleStatus(service)}
                        >
                          {active ? 'Deactivate' : 'Activate'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
