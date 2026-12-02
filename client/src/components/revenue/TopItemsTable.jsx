const TopItemsTable = ({ data = [] }) => {
  const rows = Array.isArray(data) ? data : [];

  return (
    <div className="bg-white p-6 rounded-xl shadow-md">
      <h3 className="text-lg font-semibold text-gray-800 mb-4">Top Selling Items</h3>
      {rows.length === 0 ? (
        <div className="py-12 text-center text-sm text-gray-500">
          No top-selling items recorded in this date range.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left text-gray-500">
            <thead className="text-xs text-gray-700 uppercase bg-gray-50">
              <tr>
                <th scope="col" className="px-6 py-3">Item Name</th>
                <th scope="col" className="px-6 py-3 text-right">Quantity Sold</th>
                <th scope="col" className="px-6 py-3 text-right">Total Revenue</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((item, index) => (
                <tr key={item.name || index} className="bg-white border-b hover:bg-gray-50">
                  <td className="px-6 py-4 font-medium text-gray-900 whitespace-nowrap">
                    {item.name}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {Number(item.quantity || 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-6 py-4 text-right font-semibold">
                    {Number(item.revenue || 0).toLocaleString('en-IN', {
                      style: 'currency',
                      currency: 'INR',
                      maximumFractionDigits: 0,
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default TopItemsTable;
