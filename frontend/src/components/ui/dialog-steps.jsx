import React from 'react';
import { Button } from '@/components/ui/button';

const DialogStepControls = ({ step, steps, onStepChange, viewOnly = false, children }) => {
    const isFirstStep = step === 0;
    const isLastStep = step === steps.length - 1;

    const handleNext = (event) => {
        const form = event.currentTarget.form;
        if (!viewOnly && form && !form.reportValidity()) return;
        onStepChange(step + 1);
    };

    return (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
            <div className="min-w-0 flex-1" aria-live="polite">
                <p className="text-xs font-semibold text-slate-700">{steps[step]}</p>
                <p className="text-[11px] text-slate-500">Step {step + 1} of {steps.length}</p>
                <div className="mt-1 flex gap-1" aria-hidden="true">
                    {steps.map((label, index) => (
                        <span
                            key={label}
                            className={`h-1 flex-1 rounded-full ${index <= step ? 'bg-blue-600' : 'bg-slate-200'}`}
                        />
                    ))}
                </div>
            </div>
            <div className="flex shrink-0 items-center gap-2">
                {!isFirstStep && (
                    <Button type="button" variant="outline" size="sm" onClick={() => onStepChange(step - 1)}>
                        Back
                    </Button>
                )}
                {!isLastStep && (
                    <Button type="button" size="sm" onClick={handleNext}>
                        Continue
                    </Button>
                )}
                {(viewOnly || isLastStep) && children}
            </div>
        </div>
    );
};

export { DialogStepControls };
