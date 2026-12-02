import React from 'react';
import AdminTableDetails from '../Admin/TableDetails.jsx';

const WaiterTableDetails = () => (
  <AdminTableDetails backPath="/waiter/tables" showOrderHistory={false} showTotalAmount />
);

export default WaiterTableDetails;
