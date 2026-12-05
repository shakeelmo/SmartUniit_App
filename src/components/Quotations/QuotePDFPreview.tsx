import React, { useEffect, useState } from 'react';
import { Quote } from '../../types/quotation';
import { generateQuotationPDF } from '../../utils/pdfGenerator';

interface QuotePDFPreviewProps {
  quote: Quote;
  customer: any;
  settings?: any;
  onClose: () => void;
}

const QuotePDFPreview: React.FC<QuotePDFPreviewProps> = ({ quote, customer, settings, onClose }) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfUrl, setPdfUrl] = useState('');
  const [pdfError, setPdfError] = useState('');

  useEffect(() => {
    let cancelled = false;
    let objectUrl = '';
    setPdfError('');
    setPdfUrl('');
    generateQuotationPDF({ ...quote, customer }, settings)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPdfUrl(objectUrl);
      })
      .catch((error) => {
        console.error('Error generating PDF preview:', error);
        if (!cancelled) setPdfError('Could not build the quotation PDF.');
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [quote, customer, settings]);

  const handleDownload = async () => {
    setIsGenerating(true);
    try {
      const quoteWithCustomer = {
        ...quote,
        customer: customer
      };
      
      console.log('Generating PDF with data:', quoteWithCustomer);
      console.log('Line items:', quote.lineItems);
      console.log('Customer:', customer);
      
      const pdfBlob = await generateQuotationPDF(quoteWithCustomer, settings);
      
      console.log('PDF blob generated:', pdfBlob);
      
      // Create object URL from blob
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `quotation-${quote.quoteNumber || quote.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Error generating PDF. Please try again.');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg p-6 max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-bold text-dark-900">Quotation Preview</h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="bg-gray-100 rounded-lg overflow-hidden border border-gray-200 mb-6" style={{ height: '72vh' }}>
          {pdfUrl ? (
            <iframe title="Quotation PDF" src={pdfUrl} className="w-full h-full bg-white" />
          ) : (
            <div className="h-full flex items-center justify-center text-sm text-dark-600">
              {pdfError || 'Preparing quotation PDF...'}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-dark-600 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
          >
            Close
          </button>
          <button
            onClick={handleDownload}
            disabled={isGenerating}
            className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isGenerating ? 'Generating PDF...' : 'Download PDF'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuotePDFPreview;
