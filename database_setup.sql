-- ============================================================
-- STACK ASSESSMENT SYSTEM (SAS) - Database Schema Setup
-- Version: 1.0
-- ============================================================
-- Run this script in the Supabase SQL Editor to create all
-- tables, indexes, and insert default settings/grading systems.
-- ============================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- 1. PROFILES TABLE (Stores teacher and admin profiles)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
    full_name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    role TEXT CHECK (role IN ('admin', 'teacher')) DEFAULT 'teacher' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================================
-- 2. SUBJECTS TABLE (Core and Elective subjects)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.subjects (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    subject_type TEXT CHECK (subject_type IN ('core', 'elective')) DEFAULT 'core' NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================================
-- 3. TEACHER SUBJECTS TABLE (Assigned subjects for teachers)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.teacher_subjects (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    teacher_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE NOT NULL,
    subject_id UUID REFERENCES public.subjects(id) ON DELETE CASCADE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE (teacher_id, subject_id)
);

-- ============================================================
-- 4. STUDENTS TABLE (Student records)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.students (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    index_number TEXT UNIQUE,
    full_name TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================================
-- 5. EXAMS TABLE (Mock examinations)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.exams (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    term TEXT NOT NULL,
    exam_date DATE NOT NULL,
    pass_mark INTEGER CHECK (pass_mark >= 0 AND pass_mark <= 100) DEFAULT 40 NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================================
-- 6. SCORES TABLE (Student grades/scores for exams)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.scores (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    student_id UUID REFERENCES public.students(id) ON DELETE CASCADE NOT NULL,
    subject_id UUID REFERENCES public.subjects(id) ON DELETE CASCADE NOT NULL,
    exam_id UUID REFERENCES public.exams(id) ON DELETE CASCADE NOT NULL,
    score NUMERIC(4, 1) CHECK (score >= 0 AND score <= 100) NOT NULL,
    entered_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    entered_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE (student_id, subject_id, exam_id)
);

-- ============================================================
-- 7. GRADING SYSTEM TABLE (Grading configurations)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.grading_system (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    grade TEXT NOT NULL,
    lower_bound INTEGER NOT NULL,
    upper_bound INTEGER NOT NULL,
    remark TEXT NOT NULL,
    grade_type TEXT CHECK (grade_type IN ('subject', 'average')) DEFAULT 'subject' NOT NULL,
    is_active BOOLEAN DEFAULT TRUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    UNIQUE (grade, grade_type)
);

-- ============================================================
-- 8. SCHOOL SETTINGS TABLE (General school details)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.school_settings (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    school_name TEXT NOT NULL,
    logo_url TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW()) NOT NULL
);

-- ============================================================
-- INITIAL DEFAULT DATA SEEDING
-- ============================================================

-- Insert default subject grading system rules
INSERT INTO public.grading_system (grade, lower_bound, upper_bound, remark, grade_type, is_active) VALUES
('A1', 75, 100, 'Excellent', 'subject', true),
('B2', 70, 74, 'Very Good', 'subject', true),
('B3', 65, 69, 'Good', 'subject', true),
('C4', 60, 64, 'Credit', 'subject', true),
('C5', 55, 59, 'Credit', 'subject', true),
('C6', 50, 54, 'Credit', 'subject', true),
('D7', 45, 49, 'Pass', 'subject', true),
('E8', 40, 44, 'Pass', 'subject', true),
('F9', 0, 39, 'Fail', 'subject', true)
ON CONFLICT (grade, grade_type) DO NOTHING;

-- Insert default average/overall grading system rules
INSERT INTO public.grading_system (grade, lower_bound, upper_bound, remark, grade_type, is_active) VALUES
('Excellent', 75, 100, 'Outstanding performance', 'average', true),
('Very Good', 70, 74, 'Above average performance', 'average', true),
('Good', 60, 69, 'Good performance', 'average', true),
('Credit', 50, 59, 'Satisfactory performance', 'average', true),
('Pass', 40, 49, 'Minimum passing performance', 'average', true),
('Fail', 0, 39, 'Unsatisfactory performance', 'average', true)
ON CONFLICT (grade, grade_type) DO NOTHING;

-- Insert initial placeholder school settings
INSERT INTO public.school_settings (school_name)
SELECT 'Stack Assessment School'
WHERE NOT EXISTS (SELECT 1 FROM public.school_settings);

-- Insert default common subjects to save time
INSERT INTO public.subjects (name, subject_type) VALUES
('English Language', 'core'),
('Mathematics', 'core'),
('Integrated Science', 'core'),
('Social Studies', 'core'),
('Information and Communications Technology (ICT)', 'elective'),
('Religious and Moral Education (RME)', 'elective'),
('French', 'elective')
ON CONFLICT (name) DO NOTHING;

-- ============================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grading_system ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_settings ENABLE ROW LEVEL SECURITY;

-- 1. Profiles Policies
CREATE POLICY "Enable read access for all authenticated users" ON public.profiles
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable insert for authenticated users (admins/signup)" ON public.profiles
    FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Enable update for admins or profile owner" ON public.profiles
    FOR UPDATE TO authenticated USING (
        auth.uid() = id OR 
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

CREATE POLICY "Enable delete for admins" ON public.profiles
    FOR DELETE TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

-- 2. Subjects Policies
CREATE POLICY "Enable read for all authenticated users" ON public.subjects
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable write for admins" ON public.subjects
    FOR ALL TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

-- 3. Teacher Subjects Policies
CREATE POLICY "Enable read for all authenticated users" ON public.teacher_subjects
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable write for admins" ON public.teacher_subjects
    FOR ALL TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

-- 4. Students Policies
CREATE POLICY "Enable read for all authenticated users" ON public.students
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable write for admins" ON public.students
    FOR ALL TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

-- 5. Exams Policies
CREATE POLICY "Enable read for all authenticated users" ON public.exams
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable write for admins" ON public.exams
    FOR ALL TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

-- 6. Scores Policies
CREATE POLICY "Enable read for all authenticated users" ON public.scores
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable write for teachers and admins" ON public.scores
    FOR ALL TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin' OR
        EXISTS (
            SELECT 1 FROM public.teacher_subjects
            WHERE teacher_subjects.teacher_id = auth.uid()
            AND teacher_subjects.subject_id = scores.subject_id
        )
    );

-- 7. Grading System Policies
CREATE POLICY "Enable read for all authenticated users" ON public.grading_system
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Enable write for admins" ON public.grading_system
    FOR ALL TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

-- 8. School Settings Policies
CREATE POLICY "Enable read for everyone (even anonymous for login page)" ON public.school_settings
    FOR SELECT TO public USING (true);

CREATE POLICY "Enable write for admins" ON public.school_settings
    FOR ALL TO authenticated USING (
        (auth.jwt() -> 'user_metadata' ->> 'role') = 'admin'
    );

-- ============================================================
-- 9. SUPABASE REALTIME CONFIGURATION
-- ============================================================
-- Enable Realtime replication for the scores table to allow live tracking of ongoing marks entry
ALTER PUBLICATION supabase_realtime ADD TABLE public.scores;

