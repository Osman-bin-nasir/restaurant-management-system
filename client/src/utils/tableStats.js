export const withOccupancyRate = (stats = {}) => {
  const total = Number(stats.total) || 0;
  const occupied = Number(stats.occupied) || 0;

  return {
    ...stats,
    occupancyRate: total > 0 ? ((occupied / total) * 100).toFixed(2) : '0.00',
  };
};

export const summarizeTableStats = (tables = []) => {
  const summary = {
    total: tables.length,
    available: 0,
    occupied: 0,
    reserved: 0,
  };

  for (const table of tables) {
    if (table.status === 'available') summary.available += 1;
    else if (table.status === 'occupied') summary.occupied += 1;
    else if (table.status === 'reserved') summary.reserved += 1;
  }

  return withOccupancyRate(summary);
};
