import React, { Suspense } from 'react';
import { Outlet } from 'react-router-dom';
import { Footer } from '../common/Footer';
import { LoadingSpinner } from '../common/LoadingSpinner';
import { Navbar } from '../common/Navbar';

export const PublicStudentLayout: React.FC = () => {
  return (
    <>
      <Navbar />
      <Suspense
        fallback={
          <div
            style={{
              minHeight: '65vh',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <LoadingSpinner />
          </div>
        }
      >
        <Outlet />
      </Suspense>
      <Footer />
    </>
  );
};

export default PublicStudentLayout;
