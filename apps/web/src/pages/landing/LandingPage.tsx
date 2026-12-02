import React, { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/useAuth';
import { AiAssistantSection } from './components/AiAssistantSection';
import { CoursesSection } from './components/CoursesSection';
import { FeaturesSection } from './components/FeaturesSection';
import { HeroSection } from './components/HeroSection';
import { StudyEngagementBanner } from '../../components/common/StudyEngagementBanner';
import './landing.css';

export const LandingPage: React.FC = () => {
  const { user, token } = useAuth();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  if (token && user?.role === 'ADMIN') {
    return <Navigate to="/admin" replace />;
  }

  return (
    <div className="tku-app">
      <main>
        <HeroSection />
        <StudyEngagementBanner />
        <FeaturesSection />
        <CoursesSection />
        <AiAssistantSection />
      </main>
    </div>
  );
};

export default LandingPage;
