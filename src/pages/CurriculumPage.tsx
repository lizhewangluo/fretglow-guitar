import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../services/appState';
import { CurriculumView } from '../components/CurriculumView';

export const CurriculumPage: React.FC = () => {
  const { lessonId } = useParams<{ lessonId?: string }>();
  const navigate = useNavigate();
  const { t } = useApp();

  return (
    <div className="space-y-4">
      <div className="pt-0.5">
        <h1 className="ios-large-title">{t('佳茵系统教程', 'Curriculum')}</h1>
      </div>
      <CurriculumView
        initialLessonId={lessonId}
        onLessonChange={(id) => {
          navigate(id ? `/curriculum/${encodeURIComponent(id)}` : '/curriculum', { replace: true });
        }}
      />
    </div>
  );
};
