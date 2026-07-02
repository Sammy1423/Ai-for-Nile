export type Difficulty = "easy" | "medium" | "hard";
export type QuestionType = "mcq" | "short_answer" | "essay" | "true_false";

export type FlashcardInput = {
  front: string;
  back: string;
  difficulty?: Difficulty;
};

export type ExamQuestionInput = {
  question: string;
  answer?: string;
  options?: string[];
  question_type?: QuestionType;
  difficulty?: Difficulty;
  explanation?: string;
};

export type GeneratedStudyPack = {
  title: string;
  summary: string;
  key_points: string[];
  important_terms: Array<{
    term: string;
    definition: string;
  }>;
  study_checklist: string[];
  flashcards: FlashcardInput[];
  exam_questions: ExamQuestionInput[];
};
