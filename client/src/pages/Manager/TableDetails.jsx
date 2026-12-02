import React from 'react';
import AdminTableDetails from '../Admin/TableDetails.jsx';

const ManagerTableDetails = () => (
  <AdminTableDetails backPath="/manager/tables" showOrderHistory showTotalAmount={false} />
);

export default ManagerTableDetails;
